import * as React from "react";

import { api, type PostDetail } from "../lib/api";
import { DiscussionContent } from "../components/discussion/content";
import { DiscussionMetaCard } from "../components/discussion/meta-card";
import { DiscussionMetaRow, type DiscussionMeta } from "../components/discussion/meta-row";
import { DiscussionReplies } from "../components/discussion/replies";
import { DiscussionTitleRow } from "../components/discussion/title-row";
import { OperationPanel } from "../components/discussion/operation-panel";
import { WaybackModal } from "../components/discussion/wayback-modal";
import { DiscussionNotFound } from "../components/error/scene-not-found";
import { usePageTitle } from "../lib/page-title";

function pickSnapshot(post: PostDetail, snapshotToken?: string) {
  let snap = post.snapshots[0];
  if (snapshotToken) {
    const ts = Number.parseInt(snapshotToken, 36);
    const found = post.snapshots.find(
      (candidate) => Math.abs(new Date(candidate.capturedAt).getTime() - ts) < 1500,
    );
    if (found) snap = found;
  }
  return snap;
}

export function DiscussionPage({
  id,
  snapshotToken,
}: {
  id: number;
  snapshotToken?: string;
}) {
  const [post, setPost] = React.useState<PostDetail | null>(null);
  const [error, setError] = React.useState("");
  const [refreshing, setRefreshing] = React.useState(false);
  // 「未收录/已删除」：与原版一致，落到讨论未找到页（不再自动入队抓取）
  const [notFound, setNotFound] = React.useState(false);
  const [isMetaPinned, setIsMetaPinned] = React.useState(false);

  const selectedSnapshot = post ? pickSnapshot(post, snapshotToken) : undefined;
  usePageTitle(
    notFound
      ? "帖子掘地三尺找不到"
      : selectedSnapshot
        ? `${snapshotToken ? "[快照] " : ""}${selectedSnapshot.title}`
        : undefined,
  );

  const load = React.useCallback(async () => {
    setError("");
    try {
      const detail = await api.discussion(id);
      // 原版 getDiscussionData 直接读 snapshots[0]，没有快照等同「不存在」→ notFound
      if (detail.snapshots.length === 0) {
        setNotFound(true);
        setPost(null);
        return;
      }
      setPost(detail);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 404 || /not found/i.test(e.message)) {
        setNotFound(true);
        setPost(null);
      } else {
        setError(e.message);
      }
    }
  }, [id]);

  React.useEffect(() => {
    void load();
  }, [load]);

  // 原版 layout 的 meta 悬浮判定
  React.useEffect(() => {
    const TOP_OFFSET = 50;
    let animationFrame = 0;
    const runCheck = () => {
      animationFrame = 0;
      const target = document.getElementById("discussion-meta-row");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      const isVisible = rect.top >= TOP_OFFSET && rect.top < viewportHeight;
      setIsMetaPinned(!isVisible);
    };
    const scheduleCheck = () => {
      if (animationFrame !== 0) return;
      animationFrame = window.requestAnimationFrame(runCheck);
    };
    window.addEventListener("scroll", scheduleCheck, { passive: true });
    window.addEventListener("resize", scheduleCheck);
    runCheck();
    return () => {
      window.removeEventListener("scroll", scheduleCheck);
      if (animationFrame !== 0) window.cancelAnimationFrame(animationFrame);
    };
  }, [post]);

  const authorIds = React.useMemo(
    () => new Set(post ? post.snapshots.map((snapshot) => snapshot.authorId) : []),
    [post],
  );

  const openWayback = React.useCallback(() => {
    if (window.location.hash === "#wayback") return;
    window.location.hash = "wayback";
  }, []);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await api.crawl(id);
      await new Promise((resolve) => setTimeout(resolve, 4000));
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRefreshing(false);
    }
  }

  if (notFound) {
    return <DiscussionNotFound id={id} />;
  }
  if (error && !post) {
    return (
      <Centered>
        <p className="text-sm text-destructive">{error}</p>
      </Centered>
    );
  }
  if (!post) {
    return (
      <Centered>
        <p className="text-sm text-muted-foreground">加载中…</p>
      </Centered>
    );
  }

  const snap = selectedSnapshot;
  const meta: DiscussionMeta = {
    time: new Date(post.time),
    forum: snap?.forum ?? null,
    author: snap?.author ?? null,
    allParticipantsCount: post._replyParticipantCount ?? 0,
  };

  return (
    <div className="flex flex-1 justify-center px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      <div className="relative w-full">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,8fr)_minmax(0,3.2fr)] xl:grid-cols-[minmax(0,8fr)_minmax(0,2.7fr)]">
          <main className="order-1 flex flex-col gap-8">
            <section className="flex flex-col gap-6">
              <DiscussionTitleRow post={post} snap={snap} id={id} />
              <div id="discussion-meta-row">
                <DiscussionMetaRow discussion={meta} />
              </div>

              <div className="lg:hidden">
                {snap ? (
                  <OperationPanel
                    post={post}
                    snap={snap}
                    onRefresh={() => void handleRefresh()}
                    refreshing={refreshing}
                    onOpenWayback={openWayback}
                  />
                ) : null}
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
                >
                  {error}
                </p>
              ) : null}

              <DiscussionContent id={id} snap={snap} />
            </section>

            <DiscussionReplies id={id} post={post} authorIds={authorIds} />
          </main>

          <aside className="order-2 hidden lg:block">
            <div className="sticky top-24.25 flex flex-col gap-4">
              <DiscussionMetaCard discussion={meta} pinned={isMetaPinned}>
                {snap ? (
                  <OperationPanel
                    post={post}
                    snap={snap}
                    onRefresh={() => void handleRefresh()}
                    refreshing={refreshing}
                    onOpenWayback={openWayback}
                  />
                ) : null}
              </DiscussionMetaCard>
            </div>
          </aside>
        </div>

        <WaybackModal
          postId={id}
          currentCapturedAt={snap?.capturedAt}
          targetToken={snapshotToken}
        />
      </div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center px-4 py-24">{children}</div>;
}
