/**
 * 队列消费者：processJob 分发（对标原项目 apps/worker/src/jobs.ts）。
 */

import { fetchDiscuss } from "../crawler/discuss.js";
import { AccessError } from "../crawler/errors.js";
import type { Env } from "../env.js";
import { runDiscovery } from "../discovery.js";
import { enqueue, jobKey, jobLabel, type Job } from "./jobs.js";
import {
  backfillTtlSeconds,
  leaseSeconds,
  releaseLease,
  renewLease,
} from "./lease.js";

/** 回填（向前翻页）时的入队延迟，用于平滑请求速率。
 *  请求间隔的随机化在取数层（http.ts 的 throttle）统一负责，这里保持固定小延迟。 */
const BACKFILL_DELAY_SECONDS = 2;

export async function processJob(env: Env, job: Job): Promise<void> {
  switch (job.type) {
    case "discover": {
      const result = await runDiscovery(env);
      console.log(`[discovery] ${JSON.stringify(result)}`);
      break;
    }
    case "discuss": {
      const id = job.id;
      const page = job.page ?? 1;

      const { numPages, recentReply, recentReplySnapshot } = await fetchDiscuss(
        env,
        id,
        page,
      );

      // 有最新回复但尚未归档 → 补抓最后一页。
      // 必须排除「当前页就是最后一页」：当 recentReply 根本不在这条帖的回复列表里
      // （被删除 / 被折叠 / 分页计数竞态）时它永远拿不到快照，每次都重投尾部页会让
      // 这条链无限自我循环，并独占单消费者（max_concurrency = 1）的全部配额 ——
      // 2026-09-19 实测：一条这样的死循环把约 333 次/小时的全部抓取量吃光，
      // 队列被持续喂消息，其他帖子（含 3 个待补洞的大帖）完全轮不到。
      if (recentReply && !recentReplySnapshot && page !== numPages) {
        await enqueue(env, { type: "discuss", id, page: numPages });
      }

      // 链式向前翻页
      if (page > 1) {
        await enqueue(
          env,
          { type: "discuss", id, page: Math.min(page - 1, numPages) },
          { delaySeconds: BACKFILL_DELAY_SECONDS, backfill: true },
        );
      }
      break;
    }
  }
}

/** 释放普通任务的租约；回填键按时间窗存活，任务结束不删。 */
async function settle(env: Env, job: Job): Promise<void> {
  if (job.type === "discuss" && job.backfill) return;
  const key = jobKey(job);
  if (!key) return;
  try {
    await releaseLease(env, key);
  } catch (error) {
    console.error(`[queue] lease release failed ${key}`, error);
  }
}

/** 死信队列名，与 wrangler.toml 的 dead_letter_queue 一致。 */
export const DEAD_LETTER_QUEUE = "luogu-crawl-dlq";

/**
 * 死信队列：任务已不会重投，释放它占着的租约。
 * 对应上游 BullMQ 在任务转入 failed 状态时立刻释放去重键的行为。
 */
export async function handleDeadLetter(
  batch: MessageBatch<Job>,
  env: Env,
  _ctx: ExecutionContext,
): Promise<void> {
  for (const message of batch.messages) {
    const key = jobKey(message.body);
    if (key) {
      try {
        await releaseLease(env, key);
      } catch (error) {
        console.error(`[queue] dead letter lease release failed ${key}`, error);
      }
    }
    console.warn(`[queue] dead letter, lease released: ${jobLabel(message.body)}`);
    message.ack();
  }
}

export async function handleQueue(
  batch: MessageBatch<Job>,
  env: Env,
  _ctx: ExecutionContext,
): Promise<void> {
  for (const message of batch.messages) {
    const key = jobKey(message.body);
    // 队列积压时消息可能等待很久，开始执行时把租约推到「现在 + TTL」。
    if (key) {
      const ttl =
        message.body.type === "discuss" && message.body.backfill
          ? backfillTtlSeconds(env)
          : leaseSeconds(env);
      await renewLease(env, key, ttl).catch((error: unknown) => {
        console.error(`[queue] lease renew failed ${key}`, error);
      });
    }
    try {
      await processJob(env, message.body);
      await settle(env, message.body);
      message.ack();
    } catch (error) {
      // 403/404 属永久性不可达（已删除/无权限），重试无意义，直接确认丢弃。
      if (error instanceof AccessError) {
        console.warn(
          `[queue] job not accessible, ack: ${jobLabel(message.body)}`,
          (error as Error).message,
        );
        await settle(env, message.body);
        message.ack();
        continue;
      }
      console.error(`[queue] job failed ${jobLabel(message.body)}`, error);
      message.retry({ delaySeconds: 30 });
    }
  }
}
