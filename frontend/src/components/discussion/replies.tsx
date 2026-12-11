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

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-foreground">回复</h2>
          <p className="text-sm text-muted-foreground">
            共 {post.replyCount.toLocaleString("zh-CN")} 条回复，欢迎继续交流。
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
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => void loadBefore()}
            disabled={loadingBefore}
            className="inline-flex h-9 items-center justify-center rounded-xl bg-secondary px-4 text-sm font-medium text-secondary-foreground transition hover:bg-secondary/80 disabled:opacity-50"
          >
            {loadingBefore ? "加载中..." : "加载更多"}
          </button>
        </div>
      ) : null}

      {loadingInitial ? (
        <div className="flex items-center justify-center text-sm text-muted-foreground">
          正在加载回复...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/60 px-6 py-10 text-center text-sm text-muted-foreground">
          暂无回复，快来抢沙发。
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
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => {
              if (hasMoreAfter) void loadAfter();
            }}
            disabled={loadingAfter}
            className="inline-flex h-9 items-center justify-center rounded-xl px-4 text-sm font-medium transition hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
          >
            {loadingAfter ? "加载中..." : hasMoreAfter ? "加载更多" : "你已经到底了"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
