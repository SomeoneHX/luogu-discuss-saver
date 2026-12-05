import * as React from "react";
import ReactMarkdown from "react-markdown";

import { Link } from "../App";
import { BreadcrumbSetter } from "../components/layout/breadcrumb-context";
import type { DocPage } from "../content/docs";
import { usePageTitle } from "../lib/page-title";

import "../components/markdown.css";

function DocLink({ href, children }: React.ComponentProps<"a">) {
  const target = href ?? "";
  if (target.startsWith("/")) {
    return <Link href={target}>{children}</Link>;
  }
  if (target.startsWith("mailto:") || target.startsWith("#")) {
    return <a href={target}>{children}</a>;
  }
  return (
    <a href={target} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  );
}

const MARKDOWN_COMPONENTS = { a: DocLink };

export function DocsPage({ doc }: { doc: DocPage }) {
  usePageTitle(doc.title);

  return (
    <>
      <BreadcrumbSetter
        trail={[
          { label: "首页", href: "/" },
          { label: doc.title, href: `/${doc.slug}` },
        ]}
      />
      <div className="flex flex-1 justify-center px-4 py-10 sm:px-6 lg:px-8">
        <article className="w-full max-w-4xl">
          <div className="markdown-body">
            <ReactMarkdown components={MARKDOWN_COMPONENTS}>{doc.content}</ReactMarkdown>
          </div>
        </article>
      </div>
    </>
  );
}
