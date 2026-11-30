import * as React from "react";

import { scrollToAnchor } from "../../App";
import { api, type ReplyInfo } from "../../lib/api";

export type ReplySort = "oldest" | "newest";

const PAGE_SIZE = 15;
const REFRESH_INTERVAL_MS = 3 * 60 * 1000;
const ANCHOR_BEFORE = 5;
const ANCHOR_MAX_PAGES = 20;

function readSortFromUrl(): ReplySort {
  return new URLSearchParams(window.location.search).get("order-by") === "latest"
    ? "newest"
    : "oldest";
}

function writeSortToUrl(sort: ReplySort): void {
  const params = new URLSearchParams(window.location.search);
  if (sort === "newest") {
    params.set("order-by", "latest");
  } else {
    params.delete("order-by");
  }
  const query = params.toString();
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
  );
}

function replyTime(reply: ReplyInfo): number {
  return new Date(reply.time).getTime();
}

export function useDiscussionReplies(id: number) {
  const [sort, setSortState] = React.useState<ReplySort>(readSortFromUrl);
  const [items, setItems] = React.useState<ReplyInfo[]>([]);
  const [windowStart, setWindowStart] = React.useState(0);
  const [hasMoreAfter, setHasMoreAfter] = React.useState(false);
  const [loadingInitial, setLoadingInitial] = React.useState(true);
  const [loadingBefore, setLoadingBefore] = React.useState(false);
  const [loadingAfter, setLoadingAfter] = React.useState(false);
  const [error, setError] = React.useState("");
  const [reloadToken, setReloadToken] = React.useState(0);

  const stateRef = React.useRef({ items, windowStart, hasMoreAfter, loadingInitial });
  stateRef.current = { items, windowStart, hasMoreAfter, loadingInitial };

  const setSort = React.useCallback((next: ReplySort) => {
    if (next === sort) return;
    writeSortToUrl(next);
    setSortState(next);
  }, [sort]);

  React.useEffect(() => {
    const onPopState = () => setSortState(readSortFromUrl());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    setLoadingInitial(true);
    setError("");
    setItems([]);
    setWindowStart(0);
    setHasMoreAfter(false);

    const load = async () => {
      try {
        const firstPage = await api.replies(id, PAGE_SIZE, 0, sort === "newest");
        if (cancelled) return;

        const hashMatch = /#reply-(\d+)/.exec(window.location.hash);
        const anchorId = hashMatch ? Number(hashMatch[1]) : null;
        if (!anchorId || firstPage.some((reply) => reply.id === anchorId)) {
          setItems(firstPage);
          setHasMoreAfter(firstPage.length === PAGE_SIZE);
          if (anchorId) {
            requestAnimationFrame(() => scrollToAnchor(`reply-${String(anchorId)}`));
          }
          return;
        }

        let pageStart = 0;
        let page = firstPage;
        let anchorIndex = -1;
        for (let index = 0; index < ANCHOR_MAX_PAGES && page.length === PAGE_SIZE; index += 1) {
          const found = page.findIndex((reply) => reply.id === anchorId);
          if (found >= 0) {
            anchorIndex = pageStart + found;
            break;
          }
          pageStart += PAGE_SIZE;
          page = await api.replies(id, PAGE_SIZE, pageStart, sort === "newest");
          if (cancelled) return;
        }

        if (anchorIndex < 0) {
          setItems(firstPage);
          setHasMoreAfter(firstPage.length === PAGE_SIZE);
          return;
        }

        const start = Math.max(0, anchorIndex - ANCHOR_BEFORE);
        const anchorPage = await api.replies(id, PAGE_SIZE, start, sort === "newest");
        if (cancelled) return;
        setItems(anchorPage);
        setWindowStart(start);
        setHasMoreAfter(anchorPage.length === PAGE_SIZE);
        requestAnimationFrame(() => scrollToAnchor(`reply-${String(anchorId)}`));
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) setLoadingInitial(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [id, sort, reloadToken]);

  const loadBefore = React.useCallback(async () => {
    if (loadingBefore || windowStart === 0) return;
    setLoadingBefore(true);
    try {
      const nextStart = Math.max(0, windowStart - PAGE_SIZE);
      const page = await api.replies(id, windowStart - nextStart, nextStart, sort === "newest");
      setItems((prev) => [...page, ...prev]);
      setWindowStart(nextStart);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingBefore(false);
    }
  }, [id, loadingBefore, sort, windowStart]);

  const loadAfter = React.useCallback(async () => {
    if (loadingAfter) return;
    setLoadingAfter(true);
    try {
      const skip = windowStart + items.length;
      const page = await api.replies(id, PAGE_SIZE, skip, sort === "newest");
      const seen = new Set(items.map((reply) => reply.id));
      const fresh = page.filter((reply) => !seen.has(reply.id));
      if (fresh.length > 0) setItems((prev) => [...prev, ...fresh]);
      setHasMoreAfter(page.length === PAGE_SIZE);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingAfter(false);
    }
  }, [id, items, loadingAfter, sort, windowStart]);

  const refresh = React.useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    const snapshot = stateRef.current;
    if (snapshot.loadingInitial) return;

    try {
      const newestPage = await api.replies(id, PAGE_SIZE, 0, true);
      const seen = new Set(snapshot.items.map((reply) => reply.id));
      if (sort === "newest") {
        const added = newestPage.filter((reply) => !seen.has(reply.id));
        if (added.length === 0) return;
        setItems((prev) => [...added, ...prev]);
        return;
      }

      if (snapshot.hasMoreAfter) return;
      const latest = snapshot.items[snapshot.items.length - 1];
      const added = newestPage
        .filter((reply) => !seen.has(reply.id))
        .filter((reply) => !latest || replyTime(reply) > replyTime(latest))
        .sort((a, b) => replyTime(a) - replyTime(b));
      if (added.length > 0) setItems((prev) => [...prev, ...added]);
    } catch {
      /* 自动刷新失败保持现有内容 */
    }
  }, [id, sort]);

  React.useEffect(() => {
    if (loadingInitial) return;
    const timer = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
    const onFocus = () => void refresh();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [loadingInitial, refresh]);

  return {
    items,
    sort,
    setSort,
    hasMoreBefore: windowStart > 0,
    hasMoreAfter,
    loadingInitial,
    loadingBefore,
    loadingAfter,
    error,
    loadBefore,
    loadAfter,
    retry: () => setReloadToken((token) => token + 1),
  };
}
