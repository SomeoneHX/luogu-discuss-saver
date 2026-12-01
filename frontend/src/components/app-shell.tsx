import * as React from "react";
import { createPortal } from "react-dom";
import { Home, Layers, Monitor, Moon, PanelLeft, Sun, Telescope, X } from "lucide-react";
import { Link } from "../App";
import { cn } from "../lib/utils";
import {
  BreadcrumbProvider,
  useBreadcrumbContext,
  type BreadcrumbEntry,
} from "./layout/breadcrumb-context";

const NAV_ITEMS = [
  { title: "首页", href: "/", icon: Home },
  { title: "探索", href: "/explore", icon: Telescope },
  { title: "最近", href: "/recent", icon: Layers },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({
  children,
  pathname,
}: {
  children: React.ReactNode;
  pathname: string;
}) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const closeMobile = React.useCallback(() => setMobileOpen(false), []);
  const openMobile = React.useCallback(() => setMobileOpen(true), []);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="bg-background text-foreground">
      <DesktopSidebar pathname={pathname} />
      <MobileSidebar open={mobileOpen} onClose={closeMobile} pathname={pathname} />
      <div className={cn("flex min-h-svh flex-col transition-[margin-left] duration-300 ease-in-out", "md:ml-[3.8125rem]")}>
        <BreadcrumbProvider key={pathname}>
          <TopBar
            pathname={pathname}
            onOpenSidebar={openMobile}
          />
          <div className="flex-1">{children}</div>
          <AppFooter />
        </BreadcrumbProvider>
      </div>
    </div>
  );
}

function DesktopSidebar({ pathname }: { pathname: string }) {
  return (
    <div className="pointer-events-none fixed inset-y-0 left-0 z-40 hidden md:flex">
      <aside className="group/sidebar pointer-events-auto flex h-full w-[3.8125rem] flex-col border-r bg-background/80 px-2 py-6 shadow-sm backdrop-blur transition-[width] duration-300 ease-in-out hover:w-56">
        <div className="flex flex-1 flex-col gap-6 overflow-hidden">
          <Link
            href="/"
            className="flex items-center rounded-xl px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted/40"
          >
            <img src="/logo.svg" alt="洛谷帖子保存站" className="size-5 shrink-0" />
            <span className="ml-3 whitespace-nowrap text-base/1 opacity-0 transition-opacity duration-200 group-hover/sidebar:opacity-100">
              洛谷帖子保存站
            </span>
          </Link>
          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center overflow-hidden rounded-full p-3 text-sm transition-colors duration-200",
                    active
                      ? "bg-indigo-500/85 text-white"
                      : "text-muted-foreground hover:bg-muted/85 hover:text-foreground",
                  )}
                >
                  <Icon className="size-5 shrink-0" aria-hidden />
                  <span className="ml-3 whitespace-nowrap text-base/1 opacity-0 transition-opacity duration-200 group-hover/sidebar:opacity-100">
                    {item.title}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>
    </div>
  );
}

function MobileSidebar({
  open,
  onClose,
  pathname,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
}) {
  const closeRef = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 md:hidden">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="导航菜单"
        className="absolute inset-y-0 left-0 flex w-72 max-w-[82vw] flex-col border-r bg-background px-4 py-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center rounded-xl px-2 py-1 text-sm font-semibold">
            <img src="/logo.svg" alt="洛谷帖子保存站" className="size-5" />
            <span className="ml-2 text-base">洛谷帖子保存站</span>
          </Link>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="关闭导航"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <nav className="mt-6 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center rounded-full p-3 text-sm font-medium transition-colors duration-200",
                  active
                    ? "bg-indigo-500/85 text-white"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden />
                <span className="ml-3 text-base/1 whitespace-nowrap">{item.title}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
    </div>,
    document.body,
  );
}

function TopBar({ pathname, onOpenSidebar }: { pathname: string; onOpenSidebar: () => void }) {
  const { trail } = useBreadcrumbContext();
  const crumbs = React.useMemo<BreadcrumbEntry[]>(
    () => trail ?? breadcrumbs(pathname),
    [pathname, trail],
  );
  const hideRootOnMobile = crumbs.length > 1;

  return (
    <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="-ml-1 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
          aria-label="打开导航"
        >
          <PanelLeft className="size-5" aria-hidden />
        </button>
        <nav className="flex min-w-0 items-center gap-2 text-sm font-medium">
          {crumbs.map((crumb, index) => {
            const isLast = index === crumbs.length - 1;
            const itemClass = cn(
              "truncate",
              index === 0 && hideRootOnMobile && "hidden sm:inline",
            );
            return (
              <React.Fragment key={`${crumb.label}-${String(index)}`}>
                {index > 0 ? (
                  <span
                    className={cn(
                      "text-muted-foreground/60",
                      index === 1 && hideRootOnMobile && "hidden sm:inline",
                    )}
                  >
                    /
                  </span>
                ) : null}
                {crumb.href && !isLast ? (
                  <Link
                    href={crumb.href}
                    className={cn(itemClass, "text-muted-foreground transition-colors hover:text-foreground")}
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className={itemClass}>{crumb.label}</span>
                )}
              </React.Fragment>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

function breadcrumbs(pathname: string): BreadcrumbEntry[] {
  const crumbs: BreadcrumbEntry[] = [{ label: "首页", href: "/" }];
  const clean = pathname.split("?")[0]?.split("#")[0] ?? "/";
  const segments = clean.split("/").filter(Boolean).map((segment) => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  });
  const first = segments[0];
  const second = segments[1];
  if (first === "explore") crumbs.push({ label: "探索" });
  else if (first === "recent") crumbs.push({ label: "最近" });
  else if (first === "d") {
    crumbs.push({ label: "讨论" });
    if (second) crumbs.push({ label: `#${second}` });
  } else if (first === "a") {
    crumbs.push({ label: "文章" });
  } else if (first === "p") {
    crumbs.push({ label: "云剪贴板" });
  } else if (first === "u") {
    crumbs.push({ label: "用户" });
    if (second) crumbs.push({ label: `@${second}`, href: `/u/${second}` });
  }
  return crumbs;
}

const THEME_MODES = [
  { value: "light", label: "浅色模式", Icon: Sun },
  { value: "dark", label: "深色模式", Icon: Moon },
  { value: "system", label: "自动模式", Icon: Monitor },
] as const;

type ThemeMode = (typeof THEME_MODES)[number]["value"];

function ThemeToggle() {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const [setting, setSetting] = React.useState<ThemeMode>("system");

  React.useEffect(() => {
    const stored = window.localStorage.getItem("theme");
    if (stored === "light" || stored === "dark") setSetting(stored);
  }, []);

  React.useEffect(() => {
    const apply = (mode: ThemeMode) => {
      const dark =
        mode === "dark" ||
        (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply(setting);
    if (setting === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const onChange = () => apply("system");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    }
  }, [setting]);

  const handleToggle = () => {
    const order = THEME_MODES.map((m) => m.value) as ThemeMode[];
    const next = order[(order.indexOf(setting) + 1) % order.length] as ThemeMode;
    setSetting(next);
    if (next === "system") {
      window.localStorage.removeItem("theme");
    } else {
      window.localStorage.setItem("theme", next);
    }
  };

  const currentLabel = THEME_MODES.find((mode) => mode.value === setting)?.label ?? "自动模式";
  const nextSetting = THEME_MODES[(THEME_MODES.findIndex((mode) => mode.value === setting) + 1) % THEME_MODES.length];
  const nextLabel = nextSetting?.label ?? "浅色模式";

  return (
    <button
      type="button"
      onClick={handleToggle}
      className="group flex items-center gap-1.5 rounded-full border border-border/70 bg-background/90 px-3 py-1.5 text-muted-foreground shadow-sm transition duration-200 hover:border-border hover:text-foreground"
      aria-label={`当前主题：${currentLabel}。点击切换为${nextLabel}`}
    >
      {THEME_MODES.map(({ value, Icon }) => (
        <Icon
          key={value}
          className={cn(
            "size-4 transition-all",
            mounted && value === setting
              ? "text-foreground opacity-100"
              : "opacity-40 group-hover:opacity-60",
          )}
        />
      ))}
    </button>
  );
}

const SITE_LAUNCHED_AT = new Date("2026-09-13T00:00:00+08:00");
const REPO_URL = "https://github.com/SomeoneHX/luogu-discuss-saver";

/** 网站运行时长文案，每分钟刷新 */
function useUptimeText(): string {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  let seconds = Math.max(0, Math.floor((now - SITE_LAUNCHED_AT.getTime()) / 1000));
  const days = Math.floor(seconds / 86400);
  seconds -= days * 86400;
  const hours = Math.floor(seconds / 3600);
  seconds -= hours * 3600;
  const minutes = Math.floor(seconds / 60);

  if (days > 0) return `已运行 ${days} 天 ${hours} 小时`;
  if (hours > 0) return `已运行 ${hours} 小时 ${minutes} 分钟`;
  return `已运行 ${minutes} 分钟`;
}

function AppFooter() {
  const uptime = useUptimeText();
  return (
    <footer className="border-t py-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 text-center text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">洛谷帖子保存站</span>
        <span>数据来自公开讨论页存档，仅供检索与回看。</span>
        <span>{uptime}</span>
        <span>
          开源：
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="transition-colors hover:text-foreground"
          >
            SomeoneHX/luogu-discuss-saver
          </a>
          {" · "}
          <a
            href={`${REPO_URL}/blob/main/LICENSE.md`}
            target="_blank"
            rel="noreferrer noopener"
            className="transition-colors hover:text-foreground"
          >
            AGPL-3.0
          </a>
        </span>
      </div>
    </footer>
  );
}
