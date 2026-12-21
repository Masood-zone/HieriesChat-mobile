"use client";

import { memo, useState } from "react";
import Link from "next/link";
import { Markdown } from "@/components/chat/markdown";
import { copyText } from "@/lib/utils";
import { modelLabel } from "@/lib/models";

export type UiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** The model that wrote an assistant reply. */
  model?: string | null;
  status?: "streaming" | "error" | "stopped";
  error?: string;
  /** Research topic this reply was saved to (research mode). */
  researchTopicId?: string;
};

const actionClass =
  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-sm px-2 font-label text-label-sm text-muted hover:bg-sheet hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

/** A message from the user: a soft right-aligned bubble, like Claude's. */
export const UserMessage = memo(function UserMessage({ message }: { message: UiMessage }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-lg bg-sheet px-4 py-2.5 font-body text-body-lg text-ink whitespace-pre-wrap break-words">
        {message.content}
      </div>
    </div>
  );
});

function SparkMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 26 26" aria-hidden="true">
      <path d="M13 2C13.7 7.4 16.6 10.3 22 11C16.6 11.7 13.7 14.6 13 20C12.3 14.6 9.4 11.7 4 11C9.4 10.3 12.3 7.4 13 2Z" fill="#B8963E" />
    </svg>
  );
}

/**
 * A reply: plain flowing text on the page (no bubble) under a small gold mark
 * and the model's name, with Copy and Retry under it once it is finished.
 */
export const AssistantMessage = memo(function AssistantMessage({
  message,
  isLast,
  onRetry,
}: {
  message: UiMessage;
  isLast: boolean;
  onRetry?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const streaming = message.status === "streaming";
  const empty = !message.content.trim();

  return (
    <article className="flex flex-col gap-1.5" aria-label={`Reply${message.model ? ` from ${modelLabel(message.model)}` : ""}`}>
      <div className="flex items-center gap-1.5">
        <SparkMark />
        <span className="font-label text-label-sm text-muted">{modelLabel(message.model) || "HieriesChat"}</span>
      </div>

      {empty && streaming ? (
        <p className="font-body text-body-lg text-muted">
          <span className="sr-only">Writing a reply</span>
          <span className="chat-caret" aria-hidden="true" />
        </p>
      ) : (
        !empty && (
          <div>
            <Markdown text={message.content} />
            {streaming && <span className="chat-caret" aria-hidden="true" />}
          </div>
        )
      )}

      {message.status === "stopped" && (
        <p className="font-label text-label-sm text-faint">Stopped. The text so far is saved.</p>
      )}

      {message.status === "error" && (
        <div role="alert" className="flex items-start justify-between gap-2 rounded-md border border-danger/30 bg-danger-tint px-3 py-2">
          <div className="min-w-0">
            <p className="font-label text-label-md text-on-danger-tint">
              {empty ? "Couldn't get a reply." : "The reply was cut off."}
            </p>
            {message.error && <p className="mt-0.5 truncate font-label text-label-sm text-on-danger-tint" title={message.error}>{message.error}</p>}
          </div>
          {onRetry && (
            <button type="button" onClick={onRetry} className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-sm px-3 font-label text-label-md text-on-danger-tint hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">refresh</span>
              Retry
            </button>
          )}
        </div>
      )}

      {!streaming && !empty && (
        <div className="-ml-2 flex items-center">
          <button
            type="button"
            className={actionClass}
            onClick={async () => { if (await copyText(message.content)) { setCopied(true); setTimeout(() => setCopied(false), 1500); } }}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{copied ? "check" : "content_copy"}</span>
            <span className={copied ? "" : "sr-only"}>{copied ? "Copied" : "Copy reply"}</span>
          </button>
          {isLast && onRetry && message.status !== "error" && (
            <button type="button" className={actionClass} onClick={onRetry}>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">refresh</span>
              <span className="sr-only">Regenerate reply</span>
            </button>
          )}
          {message.researchTopicId && (
            <Link href={`/research/${message.researchTopicId}`} className={`${actionClass} text-gold-text`}>
              Saved to research
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">arrow_forward</span>
            </Link>
          )}
        </div>
      )}
    </article>
  );
});
