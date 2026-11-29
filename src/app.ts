/**
 * Hono 应用（路径前缀 /api），由 Worker 入口 src/index.ts 挂载：
 *   /api/* → app.fetch；其余路径交给静态资源。
 */

import { Hono } from "hono";

import { registerApi } from "./api/routes.js";
import type { Env } from "./env.js";

export const app = new Hono<{ Bindings: Env }>();

registerApi(app);

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((err, c) => {
  console.error("[http]", err);
  return c.json({ error: err.message }, 500);
});
