import type { PostSnapshotInfo } from "../../lib/api";
import Markdown from "../markdown";

export function DiscussionContent({
  id,
  snap,
}: {
  id: number;
  snap: PostSnapshotInfo | undefined;
}) {
  return (
    <section className="space-y-6 text-base leading-relaxed text-muted-foreground sm:text-lg">
      <Markdown originalUrl={`https://www.luogu.com.cn/discuss/${String(id)}`}>
        {snap?.content || "（无内容）"}
      </Markdown>
    </section>
  );
}
