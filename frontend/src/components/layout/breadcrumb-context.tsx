import * as React from "react";

export type BreadcrumbEntry = {
  label: string;
  href?: string;
};

type BreadcrumbContextValue = {
  trail: BreadcrumbEntry[] | null;
  setTrail: React.Dispatch<React.SetStateAction<BreadcrumbEntry[] | null>>;
};

const BreadcrumbContext = React.createContext<BreadcrumbContextValue | null>(null);

export function BreadcrumbProvider({ children }: { children: React.ReactNode }) {
  const [trail, setTrail] = React.useState<BreadcrumbEntry[] | null>(null);
  const value = React.useMemo(() => ({ trail, setTrail }), [trail]);
  return <BreadcrumbContext.Provider value={value}>{children}</BreadcrumbContext.Provider>;
}

export function useBreadcrumbContext(): BreadcrumbContextValue {
  const context = React.useContext(BreadcrumbContext);
  if (!context) throw new Error("useBreadcrumbContext must be used within BreadcrumbProvider");
  return context;
}

/** 页面级面包屑：挂载时写入，卸载时清除，避免切换路由后残留上一页标题。 */
export function BreadcrumbSetter({ trail }: { trail: BreadcrumbEntry[] }) {
  const { setTrail } = useBreadcrumbContext();
  const key = trail.map((entry) => `${entry.label}\u0000${entry.href ?? ""}`).join("\u0001");

  React.useEffect(() => {
    setTrail(trail);
    return () => setTrail(null);
  }, [key, setTrail]);

  return null;
}
