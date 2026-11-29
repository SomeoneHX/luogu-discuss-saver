/**
 * 抓取任务类型与入队。
 *
 * - 生产：API 端点或 cron 唤醒 → `enqueue(...)` 发消息。
 * - 消费：同 Worker 的 queue handler → processJob 执行抓取。
 */

import type { Env } from "../env.js";

export type DiscussJob = { type: "discuss"; id: number; page?: number };
/** 发现轮：拉取讨论列表，挑出落后/新增的帖子并入队抓取。 */
export type DiscoverJob = { type: "discover" };
export type Job = DiscussJob | DiscoverJob;

export function jobLabel(job: Job): string {
  return job.type === "discover"
    ? "discover"
    : `discuss:${String(job.id)}:${String(job.page ?? 1)}`;
}

export interface EnqueueOptions {
  delaySeconds?: number;
}

/** 发消息到抓取队列；队列不可用时抛错，由调用方决定如何对外表达。 */
export async function enqueue(
  env: Pick<Env, "CRAWL_QUEUE">,
  job: Job,
  options: EnqueueOptions = {},
): Promise<void> {
  await env.CRAWL_QUEUE.send(job, {
    contentType: "json",
    ...(options.delaySeconds ? { delaySeconds: options.delaySeconds } : {}),
  });
}
