import {
  ClipboardCheck,
  ClipboardCopy,
  History,
  RefreshCcw,
  Reply,
  SquareArrowOutUpRight,
  SquareCheckBig,
} from "lucide-react";

import type { PostDetail, PostSnapshotInfo } from "../../lib/api";
import { ABSOLUTE_DATE_FORMATTER, cn, formatRelativeTime } from "../../lib/utils";
import { useClipboard } from "../comment-card";

export function OperationPanel({
  post,
  snap,
  onRefresh,
  refreshing,
  onOpenWayback,
}: {
  post: PostDetail;
  snap: PostSnapshotInfo | undefined;
  onRefresh: () => void;
  refreshing: boolean;
  onOpenWayback: () => void;
}) {
  const [copiedLink, copyLink] = useClipboard();
  const [copiedSnapshotLink, copySnapshotLink] = useClipboard();
  const [copiedTopicMarkdown, copyTopicMarkdown] = useClipboard();

  const snapshotToken = snap ? new Date(snap.capturedAt).getTime().toString(36) : "";
  const originalLink = `https://www.luogu.com.cn/discuss/${String(post.id)}`;
  const archiveLink = `${window.location.origin}/d/${String(post.id)}`;
  const archiveSnapshotLink = `${window.location.origin}/d/${String(post.id)}@${snapshotToken}`;
  const topicMarkdown = snap?.content ?? "";

  return (
    <div>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-foreground">讨论操作</h2>
        <p className="text-sm text-muted-foreground">
          快速查看讨论及其快照的属性，并进行相关操作。
        </p>
      </div>

      <dl className="mt-6 space-y-3 text-sm text-foreground">
        <StatRow
          label="洛谷回复数"
          value={`${post.replyCount.toLocaleString("zh-CN")}\u2009条`}
        />
        {post._count.replies !== post.replyCount ? (
          <StatRow
            label="已归档回复"
            value={`${post._count.replies.toLocaleString("zh-CN")}\u2009条`}
          />
        ) : null}
        <StatRow
          label="当前快照"
          value={`${post.snapshots.length.toLocaleString("zh-CN")}\u2009份`}
        />
        <StatRow label="快照标识符" value={`@${snapshotToken}`} />
        {snap ? (
          <>
            <StatRow
              label="此快照首次捕获于"
              value={ABSOLUTE_DATE_FORMATTER.format(new Date(snap.capturedAt))}
              hint={formatRelativeTime(new Date(snap.capturedAt))}
            />
            <StatRow
              label="此快照最后确认于"
              value={ABSOLUTE_DATE_FORMATTER.format(new Date(snap.lastSeenAt))}
              hint={formatRelativeTime(new Date(snap.lastSeenAt))}
            />
          </>
        ) : null}
      </dl>

      <div className="mt-6 grid gap-2">
        <a
          href={originalLink}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center justify-start gap-2 rounded-2xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
        >
          <Reply className="size-4" aria-hidden /> 查看原帖
        </a>
        <button
          type="button"
          onClick={onOpenWayback}
          className="inline-flex items-center justify-start gap-2 rounded-2xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted/60"
        >
          <History className="size-4" aria-hidden /> 时光机
        </button>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center justify-start gap-2 rounded-2xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted/60 disabled:opacity-60"
        >
          <RefreshCcw className={cn("size-4", refreshing && "animate-spin")} aria-hidden />
          更新帖子
        </button>
        <button
          type="button"
          onClick={() => copyLink(archiveLink)}
          aria-live="polite"
          className="inline-flex items-center justify-start gap-2 rounded-2xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted/60"
        >
          {copiedLink ? (
            <SquareCheckBig className="size-4" aria-hidden />
          ) : (
            <SquareArrowOutUpRight className="size-4" aria-hidden />
          )}
          复制链接
        </button>
        <button
          type="button"
          onClick={() => copySnapshotLink(archiveSnapshotLink)}
          aria-live="polite"
          className="inline-flex items-center justify-start gap-2 rounded-2xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted/60"
        >
          {copiedSnapshotLink ? (
            <SquareCheckBig className="size-4" aria-hidden />
          ) : (
            <SquareArrowOutUpRight className="size-4" aria-hidden />
          )}
          复制快照链接
        </button>
        <button
          type="button"
          onClick={() => copyTopicMarkdown(topicMarkdown)}
          aria-live="polite"
          className="inline-flex items-center justify-start gap-2 rounded-2xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted/60"
        >
          {copiedTopicMarkdown ? (
            <ClipboardCheck className="size-4" aria-hidden />
          ) : (
            <ClipboardCopy className="size-4" aria-hidden />
          )}
          复制零楼 Markdown
        </button>
      </div>
    </div>
  );
}

function StatRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="text-sm font-medium text-foreground">{value}</dd>
      {hint ? <span className="text-xs text-muted-foreground/70">{hint}</span> : null}
    </div>
  );
}
