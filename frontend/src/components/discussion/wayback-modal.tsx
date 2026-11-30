import * as React from "react";

import { Link } from "../../App";
import type { PostDetail, PostSnapshotInfo } from "../../lib/api";
import { ABSOLUTE_DATE_FORMATTER, cn } from "../../lib/utils";

export function WaybackModal({
  post,
  snap,
  onClose,
}: {
  post: PostDetail;
  snap: PostSnapshotInfo | undefined;
  onClose: () => void;
}) {
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[70vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border bg-background p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="时光机"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">时光机</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            关闭
          </button>
        </div>
        <ol className="space-y-2">
          {post.snapshots.map((snapshot) => {
            const token = new Date(snapshot.capturedAt).getTime().toString(36);
            const active = snapshot.capturedAt === snap?.capturedAt;
            return (
              <li key={snapshot.capturedAt}>
                <Link
                  href={`/d/${String(post.id)}@${token}`}
                  className={cn(
                    "flex items-center justify-between rounded-2xl border px-4 py-3 text-sm transition",
                    active
                      ? "border-primary/60 bg-primary/10 text-foreground"
                      : "border-border hover:bg-muted/50",
                  )}
                >
                  <span>{ABSOLUTE_DATE_FORMATTER.format(new Date(snapshot.capturedAt))}</span>
                  <span className="font-mono text-xs text-muted-foreground">@{token}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
