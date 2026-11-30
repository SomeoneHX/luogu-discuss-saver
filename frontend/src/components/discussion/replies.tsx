import * as React from "react";

import type { PostDetail } from "../../lib/api";
import { cn } from "../../lib/utils";
import CommentCard from "../comment-card";
import { useDiscussionReplies, type ReplySort } from "./use-replies";

const SORT_LABELS: Record<ReplySort, string> = {
  oldest: "最早优先",
  newest: "最新优先",
};

export function DiscussionReplies({
  id,
  post,
  authorIds,
}: {
  id: number;
  post: PostDetail;
  authorIds: Set<number>;
}) {
  const {
    items,
    sort,
    setSort,
    hasMoreBefore,
    hasMoreAfter,
    loadingInitial,
    loadingBefore,
    loadingAfter,
    error,
    loadBefore,
    loadAfter,
  } = useDiscussionReplies(id);
  const [sentinelNode, setSentinelNode] = React.useState<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!sentinelNode || !hasMoreAfter || loadingAfter) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadAfter();
      },
      { rootMargin: "600px" },
    );
    observer.observe(sentinelNode);
    return () => observer.disconnect();
  }, [sentinelNode, hasMoreAfter, loadingAfter, loadAfter]);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-foreground">
            回复（{post.replyCount.toLocaleString("zh-CN")}）
          </h2>
          <p className="text-sm text-muted-foreground">
            已归档 {post._count.replies.toLocaleString("zh-CN")} 条
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-border p-1 text-xs">
          {(["oldest", "newest"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setSort(value)}
              className={cn(
                "rounded-full px-3 py-1 transition",
                sort === value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {SORT_LABELS[value]}
            </button>
          ))}
        </div>
      </div>

      {error ? <p className="text-sm text-destructive">加载回复失败：{error}</p> : null}

      {hasMoreBefore ? (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => void loadBefore()}
            disabled={loadingBefore}
            className="rounded-full border border-border px-4 py-1.5 text-sm text-muted-foreground transition hover:text-foreground disabled:opacity-60"
          >
            {loadingBefore ? "正在加载…" : "加载上方回复"}
          </button>
        </div>
      ) : null}

      {loadingInitial ? (
        <div className="rounded-2xl border border-dashed border-border/60 px-6 py-10 text-center text-sm text-muted-foreground">
          正在加载回复…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/60 px-6 py-10 text-center text-sm text-muted-foreground">
          暂无已归档回复。
        </div>
      ) : (
        <ol className="space-y-6">
          {items.map((reply) => (
            <li key={reply.id}>
              <CommentCard
                reply={reply}
                isFromDiscussionAuthor={authorIds.has(reply.authorId)}
                mentionContext={{
                  kind: "discussion",
                  discussionId: id,
                  relativeReplyId: reply.id,
                  discussionAuthors: [...authorIds],
                }}
              />
            </li>
          ))}
        </ol>
      )}

      {items.length > 0 ? (
        <div id="replies-sentinel" ref={setSentinelNode} className="flex justify-center pt-2">
          {hasMoreAfter ? (
            <button
              type="button"
              onClick={() => void loadAfter()}
              disabled={loadingAfter}
              className="rounded-full border border-border px-4 py-1.5 text-sm text-muted-foreground transition hover:text-foreground disabled:opacity-60"
            >
              {loadingAfter ? "正在加载…" : "加载更多回复"}
            </button>
          ) : (
            <span className="text-xs text-muted-foreground/70">
              已显示 {items.length.toLocaleString("zh-CN")} 条已归档回复
              {post.replyCount > items.length
                ? `（洛谷共 ${post.replyCount.toLocaleString("zh-CN")} 条，其余尚未归档，可点「更新帖子」抓取）`
                : ""}
            </span>
          )}
        </div>
      ) : null}
    </section>
  );
}
