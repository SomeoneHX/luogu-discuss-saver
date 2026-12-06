/**
 * 入队租约：同一个任务键在飞时不再重复入队。
 *
 * 键与上游 BullMQ 的 deduplicationId 对齐：`discuss:<id>:<page>`，回填链追加 `:backfill`。
 * 租约在任务开始时续期、结束时删除；过期行允许被下一次获取覆盖，
 * 因此崩溃或消息丢失只会让该键在 TTL 内不可再触发，不需要额外的清理任务。
 */

import { sql } from "drizzle-orm";

import { getDb } from "../db/client.js";
import type { Env } from "../env.js";

const DEFAULT_LEASE_SECONDS = 1800;
const DEFAULT_BACKFILL_TTL_SECONDS = 3600;

function seconds(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** 普通任务的租约时长（秒）。 */
export function leaseSeconds(env: Pick<Env, "JOB_LEASE_SECONDS">): number {
  return seconds(env.JOB_LEASE_SECONDS, DEFAULT_LEASE_SECONDS);
}

/** 回填链的时间窗（秒），对应上游 BACKFILL_DUPLICATION_TTL。 */
export function backfillTtlSeconds(
  env: Pick<Env, "BACKFILL_DEDUP_TTL_SECONDS">,
): number {
  return seconds(env.BACKFILL_DEDUP_TTL_SECONDS, DEFAULT_BACKFILL_TTL_SECONDS);
}

function expiredAt(ttlSeconds: number): number {
  return Date.now() + ttlSeconds * 1000;
}

/** 获取租约。返回 false 表示该键仍被占用，本次不应重复入队。 */
export async function acquireLease(
  env: Pick<Env, "DB">,
  key: string,
  ttlSeconds: number,
): Promise<boolean> {
  const now = Date.now();
  const rows = await getDb(env).all<{ key: string }>(sql`
    INSERT INTO "JobLease" ("key", "expiresAt")
    VALUES (${key}, ${expiredAt(ttlSeconds)})
    ON CONFLICT ("key") DO UPDATE SET "expiresAt" = excluded."expiresAt"
      WHERE "JobLease"."expiresAt" <= ${now}
    RETURNING "key"
  `);
  return rows.length > 0;
}

/** 续期：任务开始执行时调用，覆盖掉入队时算出的过期时间。 */
export async function renewLease(
  env: Pick<Env, "DB">,
  key: string,
  ttlSeconds: number,
): Promise<void> {
  await getDb(env).run(sql`
    INSERT INTO "JobLease" ("key", "expiresAt")
    VALUES (${key}, ${expiredAt(ttlSeconds)})
    ON CONFLICT ("key") DO UPDATE SET "expiresAt" = excluded."expiresAt"
  `);
}

/** 释放：任务结束（成功或永久失败）后调用。 */
export async function releaseLease(
  env: Pick<Env, "DB">,
  key: string,
): Promise<void> {
  await getDb(env).run(sql`DELETE FROM "JobLease" WHERE "key" = ${key}`);
}
