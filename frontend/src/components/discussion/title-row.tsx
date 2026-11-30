import type { PostDetail, PostSnapshotInfo } from "../../lib/api";
import { BreadcrumbSetter } from "../layout/breadcrumb-context";

export function DiscussionTitleRow({
  post,
  snap,
  id,
}: {
  post: PostDetail;
  snap: PostSnapshotInfo | undefined;
  id: number;
}) {
  const title = snap?.title ?? `帖子 #${String(post.id)}`;

  return (
    <header className="space-y-4">
      <BreadcrumbSetter
        trail={[
          { label: "首页", href: "/" },
          { label: "讨论" },
          { label: title, href: `/d/${String(id)}` },
        ]}
      />
      {post.takedown ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          已被下架：{post.takedown.reason}
        </div>
      ) : null}
      <p className="text-sm font-medium text-muted-foreground">社区讨论</p>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        {title}
      </h1>
    </header>
  );
}
