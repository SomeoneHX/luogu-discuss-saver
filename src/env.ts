import type { PostLockerBinding } from "./durable/postLockerInterface.js";
import type { Job } from "./queue/jobs.js";

/** 单一 Worker 的绑定与变量：静态资源、API、队列、Cron、Durable Object。 */
export interface Env {
  DB: D1Database;
  /** 抓取队列（生产者 + 消费者）。 */
  CRAWL_QUEUE: Queue<Job>;
  /** 快照写入串行化：每个 postId 一个 Durable Object 实例。 */
  POST_LOCKER: PostLockerBinding;
  /** 洛谷小号完整 Cookie（__client_id + _uid）。 */
  LUOGU_COOKIE?: string;
  /** 单账号请求间隔下限（毫秒），默认 6000。 */
  CRAWL_MIN_INTERVAL_MS?: string;
  /** 入队租约秒数：同一任务键在飞时不再重复入队，超时自动失效，默认 1800。 */
  JOB_LEASE_SECONDS?: string;
  /** 回填链去重时间窗（秒）：同一页在窗内只入队一次，默认 3600。 */
  BACKFILL_DEDUP_TTL_SECONDS?: string;
  /**
   * 运维触发令牌：`POST /api/discussions/:id/crawl?pages=N` 需要
   * `Authorization: Bearer <该值>` 才放行。仅用于「从指定页开始补洞」这类人工干预；
   * 未设置时该通道整体关闭（返回 503）。
   */
  CRAWL_TRIGGER_TOKEN?: string;
  /** 旧帖增量抓取阈值，默认 5。 */
  REPLY_DELTA_THRESHOLD?: string;

  // ---- 自动发现（低频率 + 随机化）----
  /** 总开关，字符串 "true" 才启用。 */
  DISCOVERY_ENABLED?: string;
  /** 每次 cron 唤醒真正执行发现轮的概率（0~1），默认 0.33。 */
  DISCOVERY_PROBABILITY?: string;
  /** 夜间（北京时间 0~7 点）执行概率，默认 0（不做昼夜不停的机器）。 */
  DISCOVERY_NIGHT_PROBABILITY?: string;
  /** 发现轮随机延迟上限（秒），把执行时刻打散，默认 1800。 */
  DISCOVERY_DELAY_MAX_SECONDS?: string;
  /**
   * 发现轮定向抓取的版块 slug（逗号分隔），如 "academics,siteaffairs,service"。
   * 留空/不设 = 抓混合列表（`/discuss` 不带 forum 参数，含各题目讨论区）。
   * 题目讨论区只能发在具体题目下（题目总榜 `problem` 是聚合视图，不可单独发帖），
   * 而账号未提交过的题目其讨论区一律 403，故默认只扫可稳定获取的版块。
   */
  DISCOVERY_FORUMS?: string;
  /** 发现轮**每个版块**读取的列表页数（未设 DISCOVERY_FORUMS 时按整体页数算），默认 2。 */
  DISCOVERY_LIST_PAGES?: string;
  /** 单轮最多入队多少个帖子，默认 5。 */
  DISCOVERY_MAX_POSTS?: string;
  /** 按帖冷却下限（秒），默认 1800。 */
  DISCOVERY_POST_COOLDOWN_SECONDS?: string;
  /** 估算每页抓取耗时（秒），用于按帖子规模放大冷却，默认 20。 */
  DISCOVERY_SECONDS_PER_PAGE?: string;
  /** 入队时的随机错峰上限（秒），默认 30。 */
  DISCOVERY_STAGGER_MAX_SECONDS?: string;
}
