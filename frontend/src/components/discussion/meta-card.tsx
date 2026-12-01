import * as React from "react";

import { cn } from "../../lib/utils";
import { DiscussionMetaRow, type DiscussionMeta } from "./meta-row";

export function DiscussionMetaCard({
  discussion,
  pinned,
  children,
}: {
  discussion: DiscussionMeta;
  pinned: boolean;
  children?: React.ReactNode;
}) {
  const metaRef = React.useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = React.useState(0);

  React.useLayoutEffect(() => {
    const node = metaRef.current;
    if (!node) return;
    const updateHeight = () => {
      const next = node.scrollHeight;
      setHeight((prev) => (prev === next ? prev : next));
    };
    updateHeight();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateHeight);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className="grid transition-[grid-template-rows,gap] duration-300 ease-out"
      style={{
        gridTemplateRows: `${pinned ? height : 0}px auto`,
        gap: pinned ? "14px" : "0px",
      }}
    >
      <div
        className={cn(
          "relative h-full transition-opacity duration-300 ease-out",
          pinned ? "opacity-100" : "opacity-0",
        )}
      >
        <div className="pointer-events-none absolute inset-0" />
        <div className="h-full overflow-hidden">
          <div ref={metaRef} className="pb-2.5">
            <div className="rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm">
              <DiscussionMetaRow compact discussion={discussion} />
            </div>
            <hr className="mt-7" />
          </div>
        </div>
      </div>

      <div
        className={cn(
          "transition-transform duration-300 ease-out will-change-transform",
          pinned ? "translate-y-[2px]" : "translate-y-0",
        )}
      >
        {children}
      </div>
    </div>
  );
}
