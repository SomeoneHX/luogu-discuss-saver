-- 入队租约：同一任务键在飞时不再重复入队（见 src/queue/lease.ts）
-- 应用方式：wrangler d1 migrations apply luogu-discuss --remote

CREATE TABLE `JobLease` (
  `key` text PRIMARY KEY NOT NULL,
  `expiresAt` integer NOT NULL
);
