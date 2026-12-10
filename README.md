# luogu-discuss-saver

洛谷讨论帖存档站 —— **仅讨论帖子系统**。对洛谷社区的讨论帖（帖子 + 回复 + 多版本快照）做按需抓取、持久化与浏览，部署于单个 Cloudflare Worker（静态前端 + API + 队列消费 + Cron + Durable Object）+ D1，前端界面移植自 [luogu-archive](https://github.com/oi-zone/luogu-archive)。

## 功能

- **讨论帖浏览**：帖子正文、回复列表（分页加载）、多版本快照与「时光机」版本切换、快照链接分享
- **讨论信息流**：与 luogu-archive 相同的打分算法（近期回复加权 + 确定性抖动 + 游标分页）的瀑布流推荐
- **探索 / 最新**：热门讨论与最近归档列表
- **龙王榜**：近 20 天活跃用户排行
- **用户页**：用户快照信息、发布/回复时间线
- **按需抓取**：未收录/已删除的讨论显示「未找到」页（可点其中的「尝试保存该讨论」按钮加入抓取队列）；已归档帖子用右侧面板的「更新帖子」手动刷新
- **未找到页**：讨论、用户、文章、云剪贴板各自的未找到文案与图标移植自 luogu-archive（文章/云剪贴板本项目不归档，故不提供入队按钮）
- **自动追更（低频率 + 随机化）**：Worker cron 每小时唤醒一次，掷骰（默认 1/3）通过后入队一条带 0\~30 分钟随机延迟的发现任务；发现轮**按版块定向**读取讨论列表（`DISCOVERY_FORUMS`，默认学术版 / 站务版 / 工单反馈版）、把置顶帖降级排到最后（不跳过：置顶里常有新通告帖；洛谷列表置顶在前，若不降级会永远占满单轮名额），仅对「洛谷回复数 − 已归档数 ≥ 阈值」且超过按帖冷却的帖子入队，单轮最多 `DISCOVERY_MAX_POSTS` 个（默认 30）。北京时间 0\~7 点不执行（`DISCOVERY_*` 变量可全部调整）
- **Markdown 渲染**：移植洛谷 Markdown 方言（@提及、B 站视频、提示块、洛谷表格与代码块）、LaTeX、代码高亮；链接带悬浮预览卡，@提及带「回复推断」浮层

## 架构

静态前端、读 API、抓取消费、定时任务与 Durable Object 同属一个 Worker，数据落在 D1：

```
                    用户浏览器
                        │
                        ▼
     ┌─────────────────────────────────────┐
     │  Worker「lgds-jobs」                │
     │  ├─ dist/ 静态资源（SPA 回落）      │
     │  ├─ /api/* → Hono  读：D1；写：入队 │
     │  ├─ Queue Consumer → 抓取洛谷       │
     │  ├─ Cron（每小时）→ 自动发现轮      │
     │  └─ DO PostLocker → 快照串行写入    │
     └──────────────────┬──────────────────┘
                        ▼
                       D1
```

`/api/*` 经 `assets.run_worker_first` 先交给 Worker 脚本；其余请求匹配 `dist/` 中的静态文件，未命中的页面请求回落 `index.html`（SPA）。

**队列不可用**：Queue 不可用（配额耗尽 / 发送失败）时，`/crawl` 端点直接返回 503，不做请求内直连——抓取必须经单消费者串行执行，才能保证全局请求节流与回填链完整。

**快照写入**：`PostLocker` DO 按 postId 串行化（替代上游的 `pg_advisory_xact_lock`）；`src/crawler/persist.ts` 用 contentHash 判定内容是否变化，相同只刷新 `lastSeenAt`，不同则插入新版本。

**任务幂等**：抓取任务按 `contentHash` 幂等，重复消费不会写入重复快照；队列消息不做时效丢弃，积压任务按序消费即可自然收敛。

## 关键取数结论

| 项     | 结论                                                                                    |
| ----- | ------------------------------------------------------------------------------------- |
| 域     | `www.luogu.com.cn`。`.com` 同样架在 Cloudflare 上，边缘出站会被 CF-to-CF 拦截，不可用                    |
| 头     | `x-luogu-type: content-only`（上游 `client.ts` 同名；`x-lentille-request` 是旧别名）             |
| 鉴权    | `.cn` 需要小号 cookie（`__client_id` + `_uid`），以 secret 注入                                 |
| 响应    | HTML 文档壳，数据在 `<script id="lentille-context">` 的 JSON 中 —— 解析 lentille 数据，不解析 HTML DOM |
| 网宿 CC | 触发时返回 302 + `Set-Cookie: C3VK=...`；warmup 取 C3VK 回填 Cookie 后重试                        |

## 目录结构

```
src/                      Worker 源码
├── index.ts              入口：fetch（/api）/ queue / scheduled，导出 PostLocker
├── app.ts                Hono 应用（/api）
├── env.ts                绑定与变量
├── api/routes.ts         读 API + 抓取派发端点 + 边缘缓存
├── db/schema.ts          Drizzle SQLite schema（migrations/）
├── crawler/
│   ├── http.ts           .cn 域 + content-only 头 + cookie + C3VK 回环
│   ├── lentille.ts       提取 <script id="lentille-context"> JSON
│   ├── discuss.ts        fetchDiscuss（逐帖抓取 + 落库）/ fetchDiscussList（只读列表）
│   ├── persist.ts        快照持久化（contentHash 判定）
│   └── user.ts / problem.ts / types.ts / errors.ts / utils.ts
├── durable/
│   ├── postLocker.ts     PostLocker DO 实现
│   └── postLockerInterface.ts   DO 结构化接口
├── discovery.ts          自动发现轮（版块定向 / 置顶降级 / 冷却）
├── queue/
│   ├── jobs.ts           Job 类型 + enqueue
│   └── consumer.ts       processJob（链式回填调度）
└── query/                读路径（Drizzle 关系查询）
    ├── discussion.ts     帖子 / 回复 / 快照时间线
    ├── feed.ts           信息流打分 + 游标分页
    ├── trending.ts       龙王榜 / 探索 / 最新
    └── userProfile.ts    用户页聚合

frontend/                 静态前端（Vite + React 19 + Tailwind CSS v4，SPA）
└── src/pages/            home（信息流）/ trending（龙王榜）/ discussion / user

migrations/               D1 迁移
wrangler.toml             Worker 配置（assets / D1 / Queue / DO / cron）
```

## API 一览

| 方法   | 路径                              | 说明                                        |
| ---- | ------------------------------- | ----------------------------------------- |
| GET  | `/api/discussions`              | 帖子列表                                      |
| GET  | `/api/discussions/:id`          | 帖子详情 + 最新快照（`?capturedAt=` 定位历史快照）        |
| GET  | `/api/discussions/:id/replies`  | 回复列表（`take` / `skip` / `order=newest` 分页） |
| GET  | `/api/discussions/:id/timeline` | 快照时间线（游标分页）                               |
| GET  | `/api/replies/:id`              | 单条回复 + 最新快照                               |
| GET  | `/api/discussions/:id/reply-inference/:userId` | 回复推断：该用户在本帖的回复（`cursor` / `relativeTo` 定位，返回相邻回复 id） |
| GET  | `/api/entries`                  | 批量条目元数据（`entry-ref=type:id`，Markdown 悬浮卡/@提及外显用，边缘缓存 60s） |
| GET  | `/api/feed`                     | 信息流（游标分页，边缘缓存 60s）                        |
| GET  | `/api/trending/explore`         | 探索列表（边缘缓存 60s）                            |
| GET  | `/api/trending/recent`          | 最近归档（边缘缓存 60s）                            |
| GET  | `/api/users/:id`                | 用户页聚合数据                                   |
| GET  | `/api/users/:id/timeline`       | 用户时间线（游标分页）                               |
| POST | `/api/discussions/:id/crawl`    | 触发抓取（入队；同帖同页在飞时合并，返回 202；队列不可用返回 503） |
| —    | cron `0 * * * *` → 发现任务 | 自动追更：掷骰 + 随机延迟 + 版块定向 + 置顶降级/delta/冷却闸门（与 API 同属一个 Worker） |
| GET  | `/api/health/luogu`             | Worker 与 D1 绑定健康检查（不访问洛谷）                 |

## 部署

环境要求：Node.js ≥ 22，wrangler（devDependency 提供）并已 `wrangler login`。

```bash
# 0. 安装依赖
npm install

# 1. 创建 D1 与 Queues，并把 database_id 填进 wrangler.toml
wrangler d1 create luogu-discuss
wrangler queues create luogu-crawl
wrangler queues create luogu-crawl-dlq
npm run db:migrate:remote

# 2. 构建前端并部署（静态资源、API、队列消费者、cron、DO 一次上线）
npm run deploy

# 3. 配置 secret
wrangler secret put LUOGU_COOKIE
wrangler secret put CRAWL_TRIGGER_TOKEN   # 仅在需要 ?pages=N 补洞通道时配置

# 可选：构建时注入 Umami 统计（不设置则不加载脚本）
# VITE_UMAMI_WEBSITE_ID=... VITE_UMAMI_SRC=https://... npm run deploy

# 4. 在 Worker → Settings → Domains & Routes 绑定域名，然后验证
curl "https://<你的域名>/api/health/luogu"
```

本地开发：

```bash
npm run db:migrate:local      # 建本地 D1（.wrangler/state）
npm run build                 # 构建静态前端 → dist/
npm run dev:worker            # Worker（8787）：静态资源 + /api + 队列 + DO
npm run dev                   # 前端 Vite（5173，/api 代理到 8787）
```

> `wrangler dev` 直接托管 `dist/`，改前端后需重新 `npm run build`（或用 `npm run preview` 一次完成构建与启动）。  
> 本地 Queue 由 `wrangler dev` 模拟，消费者随 Worker 一起启动，无需额外进程。

## 抓取流程

1. 用户点「更新帖子」或访问未归档帖子 → `POST /api/discussions/:id/crawl` → 入队（队列不可用时返回 503）；
2. 同 Worker 的 Queue Consumer 消费 `discuss` 任务 → `fetchDiscuss` 抓取该帖（首楼 + 回复，链式向前翻页补齐历史回复）；
3. 快照经 `PostLocker` DO 按 postId 串行写入 D1，contentHash 幂等去重；
4. 前端重新拉取详情与回复即可看到新快照。

## 频率与合规

- **单账号请求间隔**：`CRAWL_MIN_INTERVAL_MS`（默认 6000ms），`.cn` 域请保持 ≥ 5s；
- **增量阈值**：`REPLY_DELTA_THRESHOLD`（默认 5），旧帖仅当未归档回复数超过该值才整体重抓；
- **自动发现（低频 + 随机化）**：Worker 每小时整点唤醒一次，掷骰（`DISCOVERY_PROBABILITY`，默认 1/3）通过后入队一条带 0~30 分钟随机延迟的发现任务；北京时间 0~7 点不执行；
- **入队去重**：同一帖子的同一页在队列中或执行中时不重复入队（`JOB_LEASE_SECONDS`，默认 1800s 的租约）；租约在任务成功、403/404 或进入死信队列时释放，回填链则按 `BACKFILL_DEDUP_TTL_SECONDS`（默认 3600s）的时间窗合并。重复触发返回 202 并标记 `deduped`，不做时间上的拒绝；
- **发现轮版块范围**：`DISCOVERY_FORUMS`（默认 `academics,siteaffairs,service`）逐版块取列表；留空即回到「抓混合列表」；
- **题目讨论无法自动归档**：洛谷的题目讨论**只能发在具体题目下**（`?forum=problem` 的「题目总榜」只是聚合视图，不能单独发帖），且账号**对该题目有提交记录**才能查看，否则一律 403、任务被丢弃（详见「未找到页」文案）。因此发现轮默认不扫题目讨论区——混合列表里这类帖子刷新最勤，会长期霸占单轮名额却注定失败。手工把链接丢进「尝试保存该讨论」仍可逐个尝试。

## 数据模型

从 [luogu-discussion-archive](https://github.com/piterator-org/luogu-discussion-archive) 剥离：只保留讨论帖  
（Post / Reply + 多版本快照 + 下架记录）及其外键依赖（User / UserSnapshot / Problem / Forum），剔除文章、剪贴板、判决、动态等子系统。

- `Post` / `PostSnapshot`：帖子多版本快照（title / content / author / forum 随时间变化）
- `Reply` / `ReplySnapshot`：回复多版本快照
- `Takedown`：下架记录
- `User` / `UserSnapshot`：用户名、颜色、徽章、CCF/XCPC 等级的历史快照

## 许可证

本项目基于上游 [luogu-discussion-archive](https://github.com/piterator-org/luogu-discussion-archive) 与  
[luogu-archive](https://github.com/oi-zone/luogu-archive)，以 **AGPL-3.0-only** 发布，详见 [LICENSE.md](LICENSE.md)。
