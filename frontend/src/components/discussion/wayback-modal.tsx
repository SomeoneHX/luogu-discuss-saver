import * as React from "react";
import { Loader2, X } from "lucide-react";

import { Link } from "../../App";
import {
  api,
  type SnapshotChangedField,
  type SnapshotTimelineItem,
} from "../../lib/api";
import { ABSOLUTE_DATE_FORMATTER, cn, formatRelativeTime } from "../../lib/utils";

const PAGE_SIZE = 10;
const WAYBACK_HASH = "#wayback";

const FIELD_META: Record<
  SnapshotChangedField,
  { label: string; className: string }
> = {
  title: { label: "标题变更", className: "bg-violet-500/10 text-violet-600 dark:text-violet-300" },
  content: { label: "正文变更", className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" },
  author: { label: "作者变更", className: "bg-amber-500/10 text-amber-600 dark:text-amber-300" },
  forum: { label: "版块漂移", className: "bg-sky-500/10 text-sky-600 dark:text-sky-300" },
};

function snapshotToken(capturedAt: string): string {
  return new Date(capturedAt).getTime().toString(36);
}

function badgesOf(item: SnapshotTimelineItem): { key: string; label: string; className?: string }[] {
  if (!item.hasPrevious) {
    return [{ key: "first", label: "首次捕获版本", className: "bg-muted text-muted-foreground" }];
  }
  if (item.changedFields.length === 0) {
    return [{ key: "unchanged", label: "与上一快照一致", className: "bg-muted text-muted-foreground" }];
  }
  return item.changedFields.map((field) => ({
    key: field,
    label: FIELD_META[field].label,
    className: FIELD_META[field].className,
  }));
}

export function WaybackModal({
  postId,
  currentCapturedAt,
  targetToken,
}: {
  postId: number;
  currentCapturedAt?: string;
  /** URL 里的 @快照标识；有值时自动翻页直到把它加载出来。 */
  targetToken?: string;
}) {
  const closeRef = React.useRef<HTMLButtonElement | null>(null);
  const [isOpen, setIsOpen] = React.useState(
    () => typeof window !== "undefined" && window.location.hash === WAYBACK_HASH,
  );
  const [items, setItems] = React.useState<SnapshotTimelineItem[]>([]);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState("");
  const [reloadToken, setReloadToken] = React.useState(0);

  React.useEffect(() => {
    const syncWithHash = () => {
      setIsOpen(window.location.hash === WAYBACK_HASH);
    };
    syncWithHash();
    window.addEventListener("hashchange", syncWithHash);
    window.addEventListener("popstate", syncWithHash);
    return () => {
      window.removeEventListener("hashchange", syncWithHash);
      window.removeEventListener("popstate", syncWithHash);
    };
  }, []);

  const close = React.useCallback(() => {
    if (typeof window === "undefined") return;
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}`,
    );
    setIsOpen(false);
  }, []);

  React.useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    setItems([]);
    setCursor(null);
    setHasMore(false);

    api
      .timeline(postId, PAGE_SIZE)
      .then((page) => {
        if (cancelled) return;
        setItems(page.items);
        setCursor(page.nextCursor);
        setHasMore(page.hasMore);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, postId, reloadToken]);

  const loadMore = React.useCallback(async () => {
    if (!hasMore || loadingMore || !cursor) return;
    setLoadingMore(true);
    try {
      const page = await api.timeline(postId, PAGE_SIZE, cursor);
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.capturedAt));
        return [...prev, ...page.items.filter((item) => !seen.has(item.capturedAt))];
      });
      setCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingMore(false);
    }
  }, [cursor, hasMore, loadingMore, postId]);

  const activeToken =
    targetToken ??
    (currentCapturedAt ? snapshotToken(currentCapturedAt) : null);

  // 深链接指向旧快照时，继续翻页直到目标出现（或翻完）。
  React.useEffect(() => {
    if (!isOpen || !targetToken || loading || loadingMore) return;
    if (!hasMore) return;
    if (items.some((item) => snapshotToken(item.capturedAt) === targetToken)) return;
    void loadMore();
  }, [hasMore, isOpen, items, loading, loadingMore, loadMore, targetToken]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close, isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const content = (() => {
    if (loading) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-hidden />
          正在加载历史快照…
        </div>
      );
    }
    if (error) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-destructive/90">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setReloadToken((token) => token + 1)}
            className="rounded-xl border border-border px-4 py-1.5 text-foreground transition hover:bg-muted"
          >
            重试
          </button>
        </div>
      );
    }
    if (items.length === 0) {
      return (
        <div className="flex h-full flex-col items-center justify-center text-sm text-muted-foreground/80">
          暂无快照记录。
        </div>
      );
    }
    return (
      <ol className="relative space-y-6">
        {items.map((item) => {
          const capturedAt = new Date(item.capturedAt);
          const token = snapshotToken(item.capturedAt);
          const isActive = activeToken === token;
          const badges = badgesOf(item);
          const meta = [
            `@${token}`,
            `最后确认于 ${ABSOLUTE_DATE_FORMATTER.format(new Date(item.lastSeenAt))}`,
            `版块 ${item.forum?.name ?? item.forum?.slug ?? "未知"}`,
            ...(item.author ? [`作者 ${item.author.name}`] : []),
          ];
          return (
            <li key={item.capturedAt} className="relative">
              <Link
                href={`/d/${String(postId)}@${token}`}
                onClick={close}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "group block w-full rounded-3xl border border-border/70 bg-card/70 px-5 py-4 text-left backdrop-blur-sm transition-all hover:bg-muted",
                  isActive && "bg-muted",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex flex-wrap items-center gap-2">
                    <time
                      className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
                      dateTime={item.capturedAt}
                    >
                      {ABSOLUTE_DATE_FORMATTER.format(capturedAt)} · {formatRelativeTime(capturedAt)}
                    </time>
                    <div className="-mt-0.75 inline-block">
                      {badges.map((badge) => (
                        <span
                          key={badge.key}
                          className={cn(
                            "mr-1.5 inline-flex items-center rounded-full border border-border/50 bg-muted/70 px-2.5 py-0.5 text-xs font-medium text-muted-foreground",
                            badge.className,
                          )}
                        >
                          {badge.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  {isActive ? (
                    <span className="inline-flex items-center rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary">
                      当前查看
                    </span>
                  ) : null}
                </div>

                {item.title ? (
                  <p className="mt-3 text-base leading-relaxed font-semibold text-foreground">
                    {item.title}
                  </p>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground/90">
                  {meta.map((entry) => (
                    <span key={entry} className="inline-flex items-center gap-1">
                      {entry}
                    </span>
                  ))}
                </div>
              </Link>
            </li>
          );
        })}
      </ol>
    );
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm sm:p-8"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="时光机"
        className="relative flex h-full w-full max-w-4xl flex-col overflow-hidden rounded-[2rem] border border-border bg-background shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="relative flex items-start gap-3 border-b border-border/70 px-6 py-5">
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-foreground">时光机</h2>
            <p className="text-sm text-muted-foreground">
              作为资深的考古学家，翻阅历史快照，探究帖子的演变。
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            className="absolute top-4 right-4 rounded-full p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
            aria-label="关闭时光机"
          >
            <X className="size-4" aria-hidden />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">{content}</div>

        {hasMore ? (
          <div className="flex items-center justify-center border-t border-border/70 bg-background/95 px-6 py-4">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void loadMore()}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-1.5 text-sm text-foreground transition hover:bg-muted disabled:opacity-60"
            >
              {loadingMore ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden /> 加载中…
                </>
              ) : (
                "加载更多"
              )}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
