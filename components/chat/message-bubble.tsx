"use client";

import { memo, useState } from "react";
import Link from "next/link";
import { Markdown } from "@/components/chat/markdown";
import { copyText } from "@/lib/utils";
import { modelLabel } from "@/lib/models";
import { extractImageNotes, stripImageNotes } from "@/lib/image-notes";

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
  /** Thumbnails of images attached to a user message. */
  images?: { thumbUrl: string; name: string }[];
  /** Progress shown before a reply's first words ("Reading image…"). */
  statusText?: string;
};

const actionClass =
  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-sm px-2 font-label text-label-sm text-muted hover:bg-sheet hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

/**
 * A message from the user: a soft right-aligned bubble, like Claude's, with any
 * attached images above it. The vision model's notes on the images are saved in
 * the message but hidden here, behind "What the AI saw".
 */
export const UserMessage = memo(function UserMessage({ message }: { message: UiMessage }) {
  const text = stripImageNotes(message.content);
  const notes = extractImageNotes(message.content);
  const images = message.images ?? [];
  return (
    <div className="flex flex-col items-end gap-1.5">
      {images.length > 0 && (
        <div className="flex max-w-[85%] flex-wrap justify-end gap-1.5">
          {images.map((img, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- small data: URL thumbnails, nothing for next/image to optimise
            <img
              key={i}
              src={img.thumbUrl}
              alt={img.name ? `Attached image: ${img.name}` : "Attached image"}
              className={`rounded-md border border-border bg-sheet object-cover ${images.length === 1 ? "max-h-56 max-w-full" : "h-28 w-28"}`}
            />
          ))}
        </div>
      )}
      {text && (
        <div className="max-w-[85%] rounded-lg bg-sheet px-4 py-2.5 font-body text-body-lg text-ink whitespace-pre-wrap break-words">
          {text}
        </div>
      )}
      {notes.some((n) => n.notes.startsWith("[")) && (
        <div className="flex max-w-[85%] flex-col items-end gap-1">
          {notes.map((n) => {
            const fallback = n.notes.startsWith("[No visual description");
            const failed = n.notes.startsWith("[This image could not be read");
            if (!fallback && !failed) return null;
            const reason = /^\[(?:No visual description|This image could not be read): ([^.\]]+)/.exec(n.notes)?.[1];
            return (
              <p key={n.index} role="status" className={`flex items-start gap-1 rounded-md px-2.5 py-1.5 font-label text-label-sm ${failed ? "bg-danger-tint text-on-danger-tint" : "bg-gold-tint text-gold-text"}`}>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{failed ? "visibility_off" : "text_fields"}</span>
                <span>
                  {notes.length > 1 ? `Image ${n.index}: ` : ""}
                  {failed
                    ? `Couldn't see this image${reason ? ` (${reason})` : ""}. Send it again in a minute.`
                    : `Only the text in this image was read${reason ? ` (${reason})` : ""}.`}
                </span>
              </p>
            );
          })}
        </div>
      )}
      {notes.length > 0 && (
        <details className="group max-w-[85%] self-end">
          <summary className="ml-auto flex min-h-[44px] w-fit cursor-pointer list-none items-center gap-1 rounded-sm px-2 font-label text-label-sm text-muted hover:bg-sheet hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold [&::-webkit-details-marker]:hidden">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">visibility</span>
            What the AI saw
            <span className="material-symbols-outlined text-[16px] transition-transform group-open:rotate-180" aria-hidden="true">expand_more</span>
          </summary>
          <div className="mt-1 flex flex-col gap-3 rounded-md border border-border bg-surface px-3 py-2">
            {notes.map((n) => (
              <div key={n.index}>
                {notes.length > 1 && <p className="font-label text-label-sm text-muted">Image {n.index}{n.name ? ` · ${n.name}` : ""}</p>}
                <Markdown text={n.notes} />
              </div>
            ))}
          </div>
        </details>
      )}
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
        <p className="flex items-center gap-2 font-body text-body-lg text-muted">
          {message.statusText ? (
            <>
              <span className="material-symbols-outlined animate-pulse text-[18px] text-gold-text" aria-hidden="true">image_search</span>
              <span className="font-label text-label-md">{message.statusText}</span>
            </>
          ) : (
            <>
              <span className="sr-only">Writing a reply</span>
              <span className="chat-caret" aria-hidden="true" />
            </>
          )}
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
