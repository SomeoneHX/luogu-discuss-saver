import { DiscussionMetaRow, type DiscussionMeta } from "./meta-row";

export function DiscussionMetaCard({
  discussion,
  pinned,
}: {
  discussion: DiscussionMeta;
  pinned: boolean;
}) {
  return (
    <div
      className="grid transition-[grid-template-rows,gap] duration-300 ease-out"
      style={{
        gridTemplateRows: pinned ? "auto" : "0px",
        gap: pinned ? "14px" : "0px",
      }}
    >
      <div
        className="relative h-full overflow-hidden transition-opacity duration-300 ease-out"
        style={{ opacity: pinned ? 1 : 0 }}
      >
        <div className="h-full pb-2.5">
          <div className="rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm">
            <DiscussionMetaRow compact discussion={discussion} />
          </div>
          <hr className="mt-7" />
        </div>
      </div>
    </div>
  );
}
