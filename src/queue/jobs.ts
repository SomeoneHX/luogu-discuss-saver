/**
 * 抓取任务类型与入队。
 *
 * - 生产：API 端点或 cron 唤醒 → `enqueue(...)` 发消息。
 * - 消费：同 Worker 的 queue handler → processJob 执行。
 *
 * 同一任务键在飞时不重复入队（键见 jobKey），重复触发被合并而不是被拒绝。
 */

import type { Env } from "../env.js";
import {
  acquireLease,
  backfillTtlSeconds,
  leaseSeconds,
  releaseLease,
} from "./lease.js";

export type DiscussJob = {
  type: "discuss";
  id: number;
  page?: number;
  /** 由回填链投递：去重键带 `:backfill` 后缀，按时间窗存活。 */
  backfill?: boolean;
};
/** 发现轮：拉取讨论列表，挑出落后/新增的帖子并入队抓取。 */
export type DiscoverJob = { type: "discover" };
export type Job = DiscussJob | DiscoverJob;

export function jobLabel(job: Job): string {
  return job.type === "discover"
    ? "discover"
    : `discuss:${String(job.id)}:${String(job.page ?? 1)}`;
}

/** 去重键；发现任务不参与去重（返回 null）。 */
export function jobKey(
  job: Job,
  backfill = job.type === "discuss" && job.backfill === true,
): string | null {
  if (job.type !== "discuss") return null;
  const base = jobLabel(job);
  return backfill ? `${base}:backfill` : base;
}

export interface EnqueueOptions {
  delaySeconds?: number;
  /** 回填链任务：键追加 `:backfill`，按时间窗去重。 */
  backfill?: boolean;
}

export interface EnqueueResult {
  /** false 表示该任务已在队列或执行中，本次未重复发送。 */
  queued: boolean;
}

type EnqueueEnv = Pick<
  Env,
  "CRAWL_QUEUE" | "DB" | "JOB_LEASE_SECONDS" | "BACKFILL_DEDUP_TTL_SECONDS"
>;

/** 发消息到抓取队列；队列不可用时抛错，由调用方决定如何对外表达。 */
export async function enqueue(
  env: EnqueueEnv,
  job: Job,
  options: EnqueueOptions = {},
): Promise<EnqueueResult> {
  const backfill = job.type === "discuss" && options.backfill === true;
  const key = jobKey(job, backfill);
  if (key) {
    const ttl = backfill ? backfillTtlSeconds(env) : leaseSeconds(env);
    if (!(await acquireLease(env, key, ttl))) return { queued: false };
  }

  try {
    await env.CRAWL_QUEUE.send(
      job.type === "discuss" && backfill ? { ...job, backfill: true } : job,
      {
        contentType: "json",
        ...(options.delaySeconds ? { delaySeconds: options.delaySeconds } : {}),
      },
    );
  } catch (err) {
    // 发送失败要收回租约，否则该键在 TTL 内都会被误判为“已在队列中”。
    if (key) await releaseLease(env, key).catch(() => undefined);
    throw err;
  }
  return { queued: true };
}
