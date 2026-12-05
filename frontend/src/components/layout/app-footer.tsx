import { MessageSquare, Scale } from "lucide-react";

import { Link } from "../../App";
import { IconBrandGithub } from "../tabler-icons";
import { cn } from "../../lib/utils";

const LINKS: { label: string; href?: string }[] = [
  { label: "关于", href: "/about" },
  { label: "删除政策", href: "/takedown" },
  { label: "用户协议", href: "/terms" },
  { label: "隐私政策", href: "/privacy" },
  { label: "联系我们", href: "/contact" },
];
const REPO_URL = "https://github.com/SomeoneHX/luogu-discuss-saver";
const ISSUES_URL = `${REPO_URL}/issues`;

export function AppFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("border-t bg-background/70", className)}>
      <div className="mx-auto flex w-full flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href ?? "#"}
              className={cn(
                "text-muted-foreground transition-colors hover:text-foreground",
                !item.href && "cursor-default",
              )}
              aria-disabled={!item.href}
              onClick={(event) => {
                if (!item.href) event.preventDefault();
              }}
            >
              {item.label}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            <IconBrandGithub className="relative -top-0.5 me-0.5 inline-block size-3.75" />
            GitHub&thinsp;仓库
          </a>
          <span>
            <Scale className="relative -top-0.5 me-0.75 inline-block size-3.75" />
            基于&thinsp;
            <a
              href={`${REPO_URL}/blob/main/LICENSE.md`}
              target="_blank"
              rel="noreferrer noopener"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              AGPL-3.0&thinsp;协议
            </a>
            开源
          </span>
          <a
            href={ISSUES_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            <MessageSquare className="relative -top-0.5 me-0.75 inline-block size-3.75" />
            问题反馈&thinsp;Issues
          </a>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="text-muted-foreground">&copy; 2026 SomeoneHX</span>
        </div>
      </div>
    </footer>
  );
}
