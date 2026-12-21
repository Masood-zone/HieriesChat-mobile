"use client";

// Model text as Markdown, in the HieriesChat theme. Safe by construction:
// react-markdown builds React elements (no innerHTML), raw HTML in the text is
// skipped, and only http(s)/mailto links are kept. Ported from h-chat's web app.
import { memo, useState, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { copyText } from "@/lib/utils";

const safeUrl = (url: string) => (/^(https?:|mailto:)/i.test(url) ? url : "");

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) return textOf((node as { props: { children?: ReactNode } }).props.children);
  return "";
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const code = textOf(children).replace(/\n$/, "");
  const lang = /language-([\w+-]+)/.exec(String((children as { props?: { className?: string } })?.props?.className ?? ""))?.[1];
  return (
    <div className="my-3 overflow-hidden rounded-sm border border-border bg-surface-code">
      <div className="flex items-center justify-between border-b border-border pl-3 pr-1">
        <span className="font-mono text-label-sm text-muted">{lang ?? "text"}</span>
        <button
          type="button"
          onClick={async () => { if (await copyText(code)) { setCopied(true); setTimeout(() => setCopied(false), 1500); } }}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-sm px-2 font-label text-label-sm text-muted hover:bg-sheet hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{copied ? "check" : "content_copy"}</span>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto px-3 py-3 font-mono text-mono-sm text-on-surface-code">{children}</pre>
    </div>
  );
}

const components: Components = {
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  code: ({ className, children }) =>
    className ? (
      <code className={className}>{children}</code>
    ) : (
      <code className="rounded-[5px] border border-border bg-surface-code px-1 py-px font-mono text-[0.88em] text-ink">{children}</code>
    ),
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-gold-text underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-[2px]">
      {children}
    </a>
  ),
  p: ({ children }) => <p className="my-3 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="my-3 list-disc space-y-1.5 pl-6 marker:text-faint">{children}</ul>,
  ol: ({ children }) => <ol className="my-3 list-decimal space-y-1.5 pl-6 marker:text-muted">{children}</ol>,
  li: ({ children }) => <li className="pl-1 [&>ul]:my-1.5 [&>ol]:my-1.5">{children}</li>,
  h1: ({ children }) => <h2 className="mt-5 mb-2 font-headline text-title-lg text-ink">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-5 mb-2 font-headline text-title-md text-ink">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-4 mb-1.5 font-headline text-body-lg font-semibold text-ink">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-3 mb-1 font-headline text-body-md font-semibold text-ink">{children}</h4>,
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  blockquote: ({ children }) => <blockquote className="my-3 border-l-2 border-gold pl-3 text-muted">{children}</blockquote>,
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-sm border border-border">
      <table className="w-full border-collapse text-body-md [&_tbody_tr:last-child>td]:border-b-0">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border-b border-border bg-sheet px-3 py-2 text-left font-label text-label-lg text-ink whitespace-nowrap">{children}</th>,
  td: ({ children }) => <td className="border-b border-border px-3 py-2 align-top">{children}</td>,
  hr: () => <hr className="my-5 border-border" />,
  img: ({ alt }) => <span className="text-faint">[image{alt ? `: ${alt}` : ""}]</span>, // no remote images
};

/** Memoised on the text: only the message that is still streaming re-renders. */
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="markdown break-words font-body text-body-lg text-on-background">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: false }]]}
        components={components}
        urlTransform={safeUrl}
        skipHtml
      >
        {text}
      </ReactMarkdown>
    </div>
  );
});
