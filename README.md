# luogu-discuss-saver

洛谷讨论帖存档站。只处理讨论帖子系统：按需抓取洛谷社区的帖子与回复，按内容变化保存多版本快照，并提供浏览、推荐与用户时间线。线上站点：<https://luogu.sohx.asia>。

整站部署为单个 Cloudflare Worker：`dist/` 静态前端、`/api` 读接口、抓取队列消费者、Cron 定时任务与 Durable Object 同属一个 Worker，数据存放在 D1。前端界面与数据模型取自 [luogu-archive](https://github.com/oi-zone/luogu-archive)（原 `piterator-org/luogu-discussion-archive`，已迁移至 `oi-zone`）。

## 功能

**浏览**

- **社区精选**：首页信息流，候选为近 14 天更新的帖子；按近期回复加权、36 小时半衰期衰减与确定性抖动打分，游标分页。
- **探索**：近 15 天有回复的帖子，按回复时间活跃度排序；侧栏「龙王榜」为近 20 天发帖与回复活跃用户排行。
- **最近**：近 7 天发布的帖子，按回复数热度排序。
- **讨论页**：帖子正文、回复列表（分页、正序/倒序）、版块与作者信息、洛谷回复数与已归档回复数对比。
- **快照**：每份快照带快照标识（`@<base36 时间戳>`）；操作面板可复制帖子链接与当前快照链接。「时光机」按时间列出快照，并标注标题、正文、作者、版块变更。
- **用户页**：最新资料与统计（发帖、文章、互动、陶片、获赞、收藏）、历史用户名外显、讨论时间线（游标分页）。
- **静态页**：关于、删除政策、用户协议、隐私政策、联系我们。

**归档**

- 首页输入框接受洛谷讨论帖链接或纯数字 ID，识别后加入抓取队列。
- 未收录或已删除的帖子显示未找到页；未找到页提供「尝试保存该讨论」按钮。
- 已归档帖子可在讨论页手动「更新帖子」。
- Cron 自动发现活跃讨论（低频、随机化、按版块定向），详见[自动发现](#自动发现)。
- 文章与云剪贴板不归档，对应路径只显示未找到页。

**渲染**

- 讨论正文与回复按洛谷 Markdown 方言渲染：`:::info` 一类提示块、B 站视频、洛谷表格、代码块、LaTeX。
- 链接带悬浮预览卡（`/api/entries` 批量取元数据），@提及旁可查看该用户在本帖中的回复。
- 代码高亮、标题锚点、回复锚点跳转。

## 架构

```
                       用户浏览器
                           │
                           ▼
        ┌──────────────────────────────────────┐
        │ Worker「lgds-jobs」                  │
        │  ├─ dist/ 静态资源（SPA 回落）       │
        │  ├─ /api/* → Hono：读 D1，写入队     │
        │  ├─ Queue Consumer → 抓取洛谷        │
        │  ├─ Cron（每小时）→ 发现任务         │
        │  └─ DO PostLocker → 快照串行写入     │
        └──────────────────┬───────────────────┘
                           ▼
                          D1
```

- `wrangler.toml` 的 `assets.run_worker_first = ["/api/*"]` 让 API 先进入 Worker 脚本；其余请求命中 `dist/` 静态文件，未命中的页面请求回落 `index.html`。
- 读接口直接查 D1；写操作只有一种：把抓取或发现任务发进队列，由同一 Worker 的消费者执行。
- 队列不可用（配额耗尽、发送失败）时，`POST /api/discussions/:id/crawl` 返回 503，不在请求内直连洛谷。抓取必须经单消费者串行执行，才能保持全局请求节流与回填链完整。
- 快照写入经 `PostLocker` Durable Object，每个 `postId` 一个实例，用 DO 的单线程特性替代上游的 `pg_advisory_xact_lock`。
- `src/crawler/persist.ts` 用 `contentHash` 判断内容是否变化：相同则只刷新 `lastSeenAt`，不同则插入新版本。
- `JobLease` 表按任务键去重，同一任务在队列中或执行中不会重复入队。
- `/api/feed`、`/api/trending/*`、`/api/entries` 走 Cache API 边缘缓存，TTL 60 秒。

## 目录结构

```
src/                        Worker 源码
├── index.ts                入口：fetch / queue / scheduled，导出 PostLocker
├── app.ts                  Hono 应用（/api）
├── env.ts                  绑定与变量
├── api/routes.ts           读接口、抓取派发、边缘缓存、健康检查
├── db/
│   ├── client.ts           Drizzle 实例
│   └── schema.ts           D1 schema（对应 migrations/）
├── crawler/
│   ├── http.ts             洛谷取数：域名、请求头、cookie、C3VK 回环、节流
│   ├── client.ts           命名路由 → lentille 数据
│   ├── routes.ts           洛谷路由表（discuss.show / discuss.list）
│   ├── lentille.ts         提取 <script id="lentille-context"> 中的 JSON
│   ├── discuss.ts          fetchDiscuss（逐帖抓取落库）/ fetchDiscussList（只读列表）
│   ├── persist.ts          快照持久化（contentHash 判重）
│   ├── user.ts             用户与用户快照
│   ├── problem.ts          题目维表
│   └── types.ts / errors.ts / utils.ts
├── durable/
│   ├── postLocker.ts       PostLocker DO 实现
│   └── postLockerInterface.ts
├── queue/
│   ├── jobs.ts             任务类型、任务键、入队
│   ├── lease.ts            JobLease 获取 / 续期 / 释放
│   └── consumer.ts         processJob、回填链、死信队列
├── discovery.ts            自动发现轮
└── query/
    ├── discussion.ts       帖子 / 回复 / 快照时间线 / 回复推断
    ├── entries.ts          链接与 @提及的批量元数据
    ├── feed.ts             信息流打分与游标分页
    ├── trending.ts         探索 / 最近 / 龙王榜
    └── userProfile.ts      用户页聚合与时间线

frontend/                  静态前端（Vite + React 19 + Tailwind CSS v4）
├── src/App.tsx             History API 路由
├── src/pages/             home / trending / discussion / user / docs
├── src/components/        discussion、feed、markdown、error 等
├── src/content/docs/      关于、删除政策、协议、隐私、联系方式（Markdown）
└── vendor/remark-lda-lfm/ 洛谷 Markdown 方言插件

migrations/                D1 迁移（0001–0004）
wrangler.toml              Worker 配置：assets / D1 / Queue / DO / Cron / 变量
```

前端路由：`/` 社区精选，`/explore` 探索，`/recent` 最近，`/d/:id` 讨论，`/d/:id@<快照标识>` 带快照标识的讨论链接，`/u/:id` 用户，`/about` `/takedown` `/terms` `/privacy` `/contact` 文档页。

## 本地开发

环境要求：Node.js 20 以上；`wrangler login` 仅部署时需要。

```bash
npm install

# 本地 D1（数据落在 .wrangler/state）
npm run db:migrate:local

# 构建静态前端 → dist/
npm run build

# Worker：静态资源 + /api + 队列 + DO，默认 http://127.0.0.1:8787
npm run dev:worker

# 前端 Vite：http://localhost:5173，/api 代理到 8787
npm run dev
```

`wrangler dev` 直接托管 `dist/`，改前端后需重新 `npm run build`；`npm run preview` 一次完成构建与启动。

本地凭据放在 `.dev.vars`（已 gitignore）：

```
LUOGU_COOKIE="__client_id=...; _uid=..."
CRAWL_TRIGGER_TOKEN="..."
```

`LUOGU_COOKIE` 是洛谷小号的完整 Cookie，抓取时随请求发送；`CRAWL_TRIGGER_TOKEN` 仅用于运维补洞通道，可不填。

## 部署

```bash
# 1. 创建 D1 与两个队列
wrangler d1 create luogu-discuss
wrangler queues create luogu-crawl
wrangler queues create luogu-crawl-dlq

# 2. 把新库的 database_id 填进 wrangler.toml 的 [[d1_databases]]
#    同时按需修改 name 与 [[routes]]（默认 luogu.sohx.asia）

# 3. 应用迁移
npm run db:migrate:remote

# 4. 构建前端并一次上线静态资源、API、队列消费者、Cron、DO
npm run deploy

# 5. 配置 secret
wrangler secret put LUOGU_COOKIE
wrangler secret put CRAWL_TRIGGER_TOKEN   # 可选

# 6. 绑定域名后验证（该接口只检查 Worker 与 D1，不访问洛谷）
curl "https://<域名>/api/health/luogu"
```

构建时注入 Umami 统计（不设置 `VITE_UMAMI_WEBSITE_ID` 则不加载脚本）：

```bash
VITE_UMAMI_WEBSITE_ID=... VITE_UMAMI_SRC=https://... npm run deploy
```

`VITE_UMAMI_SRC` 缺省为 `/script.js`；`VITE_UMAMI_HOST_URL` 可覆盖上报地址。

## 配置

### Secret

| 名称 | 必需 | 说明 |
| --- | --- | --- |
| `LUOGU_COOKIE` | 是 | 洛谷小号完整 Cookie，需包含 `__client_id` 与 `_uid` |
| `CRAWL_TRIGGER_TOKEN` | 否 | 运维补洞通道的 Bearer 令牌；未设置时 `?pages=` 通道关闭并返回 503 |

### 变量（`wrangler.toml` 的 `[vars]`）

| 名称 | 默认值 | 说明 |
| --- | --- | --- |
| `CRAWL_MIN_INTERVAL_MS` | `6000` | 单账号请求最小间隔；实际间隔为最小值加 0~10 秒抖动，即 6~16 秒 |
| `JOB_LEASE_SECONDS` | `1800` | 普通任务入队租约，在飞期间不重复入队 |
| `BACKFILL_DEDUP_TTL_SECONDS` | `3600` | 回填链任务键的时间窗，窗内同一页只入队一次 |
| `REPLY_DELTA_THRESHOLD` | `5` | 已归档帖子的增量闸门：洛谷回复数减已归档回复数达到该值才重抓 |
| `DISCOVERY_ENABLED` | `true` | 自动发现总开关，仅字符串 `"true"` 启用 |
| `DISCOVERY_PROBABILITY` | `0.33` | 每次 cron 唤醒执行发现轮的概率，约合平均 3 小时一轮 |
| `DISCOVERY_NIGHT_PROBABILITY` | `0` | 北京时间 0:00–6:59 的执行概率，默认不执行 |
| `DISCOVERY_DELAY_MAX_SECONDS` | `1800` | 发现任务入队时的随机延迟上限 |
| `DISCOVERY_FORUMS` | `academics,siteaffairs,service` | 定向版块，逗号分隔；留空则抓混合列表 |
| `DISCOVERY_LIST_PAGES` | `1` | 每个版块读取的列表页数（每页 30 条） |
| `DISCOVERY_MAX_POSTS` | `30` | 单轮最多入队的帖子数 |
| `DISCOVERY_POST_COOLDOWN_SECONDS` | `1800` | 按帖冷却下限；实际冷却取该值与「页数 × 每页耗时」的较大者 |
| `DISCOVERY_SECONDS_PER_PAGE` | `20` | 估算每页抓取耗时，用于按帖子规模放大冷却 |
| `DISCOVERY_STAGGER_MAX_SECONDS` | `30` | 入队时的随机错峰上限 |

表中数值取自 `wrangler.toml`。未配置时，`DISCOVERY_LIST_PAGES` 与 `DISCOVERY_MAX_POSTS` 的代码回退值分别为 2 和 5。

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/discussions?ids=1,2,3` | 批量取帖子卡片元数据（无 `ids` 返回空数组） |
| GET | `/api/discussions/:id` | 帖子详情与最新快照，含回复数、快照数、参与人数等计数 |
| GET | `/api/discussions/:id/replies` | 回复列表；`take`（默认 10）、`skip`、`order=newest`（或 `orderBy=time_desc`）、`takeAfterReply`（回复 id，取该回复之后的回复） |
| GET | `/api/discussions/:id/timeline` | 快照时间线；`take`、`cursor`（Unix 秒），返回变更字段、`hasMore` 与 `nextCursor` |
| GET | `/api/discussions/:id/snapshot?capturedAt=` | 指定时间的帖子快照；`capturedAt` 为 Unix 秒 |
| GET | `/api/discussions/:id/reply-inference/:userId` | 回复推断：该用户在本帖的回复，`cursor` / `relativeTo` 定位，返回相邻回复 id |
| GET | `/api/replies/:id` | 单条回复及其最新快照 |
| GET | `/api/entries?entry-ref=type:id` | 批量条目元数据，最多 50 条；`type` 可为 `user` / `discuss` / `article` / `paste` / `problem`，后三者返回 `data: null`。边缘缓存 60s |
| GET | `/api/feed?limit=&cursor=` | 社区精选信息流，`limit` 默认 30；边缘缓存 60s |
| GET | `/api/trending/explore?limit=&userLimit=` | 探索列表与龙王榜；边缘缓存 60s |
| GET | `/api/trending/recent?limit=` | 最近列表；边缘缓存 60s |
| GET | `/api/users/:id` | 用户页聚合：资料、历史用户名、统计、首屏时间线 |
| GET | `/api/users/:id/timeline?limit=&cursor=` | 用户时间线翻页 |
| POST | `/api/discussions/:id/crawl` | 入队抓取；去重时返回 202 与 `deduped: true`；队列不可用返回 503 |
| POST | `/api/discussions/:id/crawl?pages=N,M` | 运维补洞：从指定页开始回填，需 `Authorization: Bearer $CRAWL_TRIGGER_TOKEN` |
| GET | `/api/health/luogu` | 检查 Worker 与 D1 绑定（不访问洛谷） |

## 抓取流程

1. 用户提交链接/ID、点击「更新帖子」或「尝试保存该讨论」，或发现轮命中闸门 → 入队 `discuss` 任务。普通任务从第 1 页开始；发现轮从该帖最后一页开始。
2. 同一 Worker 的队列消费者执行 `fetchDiscuss`：取指定页的帖子与回复，先 upsert User / UserSnapshot / Problem / Forum / Post / Reply 维度行，再写快照。
3. 快照经 `PostLocker` 按 `postId` 串行写入 D1。帖子正文、标题、作者、版块、置顶/锁定状态与置顶回复组成 `contentHash`；回复按内容单独计算。
4. 若洛谷最新回复尚无快照且当前页不是最后一页，补抓最后一页。
5. 若当前页大于 1，投递上一页继续向前回填，延迟 2 秒。
6. 前端重新拉取详情与回复即可看到新快照。

队列配置为一次领取 1 条消息、并发 1、批等待 1 秒。CPU 上限按单次调用计算，批内多条消息会累加；取数层的节流又是按 isolate 独立计时，只有串行消费才能让「一个请求间隔」成为全局密度。失败任务重试 5 次后进入死信队列；死信队列同样被消费，用于释放该任务占用的租约。403/404 属于永久不可达，直接确认丢弃。

## 自动发现

每小时整点唤醒一次，不直接抓取：

1. `DISCOVERY_ENABLED` 为 `true`，且北京时间不在 0:00–6:59；
2. 按 `DISCOVERY_PROBABILITY` 掷骰，未通过则本轮不产生任何请求；
3. 通过后入队一条带 0~30 分钟随机延迟的 `discover` 任务，实际执行时刻被打散；
4. 发现轮按 `DISCOVERY_FORUMS` 逐版块读取列表（每版块 `DISCOVERY_LIST_PAGES` 页），按帖子最后活跃时间合并排序；
5. 置顶帖保留在候选内但排到非置顶之后，避免置顶长期占满单轮名额；
6. 新帖直接入队；已归档帖需满足「洛谷回复数 − 已归档回复数 ≥ `REPLY_DELTA_THRESHOLD`」，并通过按帖冷却（`max(DISCOVERY_POST_COOLDOWN_SECONDS, 页数 × DISCOVERY_SECONDS_PER_PAGE)`）；
7. 单轮最多 `DISCOVERY_MAX_POSTS` 个，逐条带 0~30 秒随机错峰入队；
8. 每轮结果写入 `DiscoveryRun` 表（扫描数、命中数、入队 id 与每帖判定明细，明细最多 60 条），可直接查 D1 回答「某帖为什么没抓」。

## 取数约束

| 项 | 说明 |
| --- | --- |
| 域名 | `https://www.luogu.com.cn`。`.com` 也架在 Cloudflare 上，Worker 出站会被 CF-to-CF 拦截，不可用 |
| 请求头 | `x-luogu-type: content-only` |
| 鉴权 | 需要小号 Cookie（`__client_id` + `_uid`），以 secret 注入 |
| 响应 | HTML 文档壳，数据在 `<script id="lentille-context">` 的 JSON 中；解析 lentille 数据，不解析 DOM |
| 网宿 CC | 触发时返回 302 与 `Set-Cookie: C3VK=...`，记录该 cookie 后立即重试一次 |
| 节流 | 模块级最小间隔加 0~10 秒抖动；`max_concurrency = 1` 下等效全局限速，多 isolate 时各自计时 |

## 数据模型

只保留讨论帖（Post / Reply + 多版本快照 + 下架记录）及其外键依赖（User / UserSnapshot / Problem / Forum），剔除文章、剪贴板、判决、动态等子系统。

| 表 | 内容 |
| --- | --- |
| `Post` / `PostSnapshot` | 帖子基本信息与多版本快照（标题、正文、作者、版块、置顶、锁定、置顶回复） |
| `Reply` / `ReplySnapshot` | 回复基本信息与多版本快照 |
| `PostTakedown` / `ReplyTakedown` | 帖子与回复的下架记录 |
| `User` / `UserSnapshot` | 用户名、颜色、徽章、CCF/XCPC 等级、签名等历史快照 |
| `Problem` / `Forum` | 题目与版块维表 |
| `JobLease` | 入队去重租约 |
| `DiscoveryRun` | 自动发现轮运行记录 |

`PostSnapshot` 与 `ReplySnapshot` 以 `(id, capturedAt)` 为主键，额外保存 `lastSeenAt` 与 `contentHash`。

## 已知限制

- **题目讨论无法稳定自动归档**：洛谷的题目讨论只能发在具体题目下，`?forum=problem` 的题目总榜只是聚合视图；账号未在对应题目提交过时，讨论区一律 403，任务被丢弃。混合列表里这类帖子刷新最勤，会长期占满单轮名额且注定失败，因此发现轮默认不扫题目讨论区。手工提交链接仍可逐个尝试。
- **未收录与已删除都表现为未找到**：站点不区分「洛谷上已删除」与「尚未归档」，统一显示未找到页；需要用户手动加入队列后才能确认结果。
- **抓取依赖队列**：队列不可用时抓取入口直接失败，不会退化为请求内抓取，因此不会绕过节流与回填链。
- **历史用户名来自快照**：只有在抓取到该用户的帖子或回复时才会记录新快照，未出现过的历史变更无法补全。

## 许可证

以 **AGPL-3.0-only** 发布，详见 [LICENSE.md](LICENSE.md)。上游项目：[luogu-archive](https://github.com/oi-zone/luogu-archive)。
