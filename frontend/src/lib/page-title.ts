import * as React from "react";

export const SITE_NAME = "洛谷帖子保存站";

export function formatPageTitle(title?: string | null): string {
  const trimmed = title?.trim();
  return trimmed ? `${trimmed} · ${SITE_NAME}` : SITE_NAME;
}

/** 统一设置 document.title；传空值表示回到站点默认标题。 */
export function usePageTitle(title?: string | null): void {
  React.useEffect(() => {
    document.title = formatPageTitle(title);
  }, [title]);
}
