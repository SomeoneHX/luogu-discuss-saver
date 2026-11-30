import * as React from "react";

const UMAMI_SRC = import.meta.env.VITE_UMAMI_SRC as string | undefined;
const UMAMI_WEBSITE_ID = import.meta.env.VITE_UMAMI_WEBSITE_ID as string | undefined;
const UMAMI_HOST_URL = import.meta.env.VITE_UMAMI_HOST_URL as string | undefined;

/** 配置 VITE_UMAMI_WEBSITE_ID 后才挂载统计脚本。 */
export function Analytics() {
  React.useEffect(() => {
    if (!UMAMI_WEBSITE_ID) return;
    if (document.querySelector("script[data-website-id]")) return;
    const script = document.createElement("script");
    script.src = UMAMI_SRC || "/script.js";
    script.defer = true;
    script.dataset.websiteId = UMAMI_WEBSITE_ID;
    if (UMAMI_HOST_URL) script.dataset.hostUrl = UMAMI_HOST_URL;
    script.dataset.excludeHash = "true";
    document.head.appendChild(script);
  }, []);

  return null;
}

export function UtmCleaner({ pathname }: { pathname: string }) {
  React.useEffect(() => {
    const url = new URL(window.location.href);
    const keys = [...url.searchParams.keys()].filter((key) => key.startsWith("utm_"));
    if (keys.length === 0) return;
    for (const key of keys) url.searchParams.delete(key);
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [pathname]);

  return null;
}
