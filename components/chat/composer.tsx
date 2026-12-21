"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { ModelPicker } from "@/components/chat/model-picker";
import { MAX_IMAGES } from "@/lib/models";
import { DOCUMENT_ACCEPT, formatBytes } from "@/lib/document-reader";

export type ComposerHandle = { focus: () => void };

type DocChip = { id: string; name: string; size: number; words: number };
type ImageChip = { thumbUrl: string; name: string };

const iconButton =
  "inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

/**
 * The message box: an auto-growing text area on top (up to ~6 lines), and a
 * row of controls under it: attach (documents, photos and images), search mode,
 * research mode, the model chip and Send (which turns into Stop while a reply
 * is streaming). Attached images show as thumbnails above the box.
 */
export const Composer = forwardRef<ComposerHandle, {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  streaming: boolean;
  model: string;
  onModelChange: (id: string) => void;
  searchMode: boolean;
  onSearchMode: (v: boolean) => void;
  researchMode: boolean;
  onResearchMode: (v: boolean) => void;
  documents: DocChip[];
  onRemoveDocument: (id: string) => void;
  /** Reading a document: "Reading notes.pdf · 40%". */
  progress: string | null;
  onAttach: (files: File[]) => void;
  images: ImageChip[];
  onRemoveImage: (index: number) => void;
  uploading: boolean;
  uploadError: string | null;
}>(function Composer(props, ref) {
  const area = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => area.current?.focus() }), []);

  // Grow with the text, up to about six lines, then scroll inside.
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 6 * 24 + 20)}px`;
  }, [props.value]);

  const canSend = (!!props.value.trim() || props.images.length > 0) && !props.streaming && !props.uploading;
  const toggle = (on: boolean) => `${iconButton} ${on ? "bg-gold-tint text-gold-text" : "text-muted hover:bg-sheet hover:text-ink"}`;

  return (
    <div className="flex flex-col gap-1.5">
      {props.images.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Attached images">
          {props.images.map((img, i) => (
            <li key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- local data: URL thumbnail */}
              <img src={img.thumbUrl} alt={img.name} className="h-16 w-16 rounded-md border border-border object-cover" />
              <button
                type="button"
                aria-label={`Remove ${img.name}`}
                onClick={() => props.onRemoveImage(i)}
                className="absolute -top-3 -right-3 inline-flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink text-surface shadow">
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">close</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {(props.documents.length > 0 || props.progress || props.uploadError || props.searchMode || props.researchMode) && (
        <div className="flex max-h-[112px] flex-wrap items-center gap-1.5 overflow-y-auto py-0.5">
          {props.documents.length > 2 && (
            <span className="w-full font-label text-label-sm text-muted">
              {props.documents.length} documents · {formatBytes(props.documents.reduce((n, d) => n + d.size, 0))}, read on this device
            </span>
          )}
          {props.documents.map((d) => (
            <span key={d.id} title={`${d.name} · ${formatBytes(d.size)} · ${d.words.toLocaleString()} words`} className="inline-flex h-8 max-w-full items-center gap-1 rounded-full border border-border bg-surface pl-2">
              <span className="material-symbols-outlined text-[16px] text-gold-text" aria-hidden="true">description</span>
              <span className="max-w-[112px] truncate font-label text-label-sm text-ink">{d.name}</span>
              <span className="sr-only">{formatBytes(d.size)}</span>
              {/* 44px touch target, drawn inside the 32px chip */}
              <button type="button" aria-label={`Remove ${d.name}`} onClick={() => props.onRemoveDocument(d.id)} className="-my-1.5 inline-flex h-11 w-9 items-center justify-center rounded-full text-muted hover:bg-sheet focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
              </button>
            </span>
          ))}
          {props.progress && <p className="w-full font-label text-label-sm text-muted" role="status">{props.progress}</p>}
          {props.searchMode && <span className="rounded-full bg-gold-tint px-2.5 py-1 font-label text-label-sm text-gold-text">Search mode</span>}
          {props.researchMode && <span className="rounded-full bg-research-tint px-2.5 py-1 font-label text-label-sm text-on-research-tint">Saving to Research</span>}
          {props.uploadError && <p className="w-full font-label text-label-sm text-danger" role="alert">{props.uploadError}</p>}
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface px-2 pt-2 pb-1 shadow-[0_1px_2px_rgba(20,33,61,0.04)] focus-within:border-gold/60">
        <textarea
          ref={area}
          rows={1}
          value={props.value}
          placeholder={props.images.length ? "Ask about the image (optional)" : "Message HieriesChat"}
          aria-label="Message HieriesChat"
          onChange={(e) => props.onChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter adds a line. isComposing: not while typing with an IME.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (canSend) props.onSend();
            }
          }}
          className="block max-h-[164px] min-h-[44px] w-full resize-none border-0 bg-transparent px-2 py-2.5 font-body text-body-lg text-ink placeholder:text-faint focus:outline-none focus:ring-0"
        />
        <div className="flex items-center gap-0.5">
          <button type="button" aria-label={`Attach documents or up to ${MAX_IMAGES} images`} disabled={props.uploading || props.streaming} onClick={() => fileInput.current?.click()} className={`${iconButton} text-muted hover:bg-sheet hover:text-ink disabled:text-faint`}>
            <span className={`material-symbols-outlined text-[22px] ${props.uploading ? "animate-spin" : ""}`} aria-hidden="true">{props.uploading ? "progress_activity" : "add"}</span>
          </button>
          <input ref={fileInput} type="file" multiple accept={`${DOCUMENT_ACCEPT},image/*`} className="hidden" onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (files.length) props.onAttach(files); }} />
          <button type="button" aria-pressed={props.searchMode} onClick={() => props.onSearchMode(!props.searchMode)} className={toggle(props.searchMode)}>
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">travel_explore</span>
            <span className="sr-only">Search mode</span>
          </button>
          <button type="button" aria-pressed={props.researchMode} onClick={() => props.onResearchMode(!props.researchMode)} className={toggle(props.researchMode)}>
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">auto_stories</span>
            <span className="sr-only">Save replies to Research</span>
          </button>
          <div className="ml-auto flex items-center gap-0.5">
            <ModelPicker value={props.model} onChange={props.onModelChange} />
            {props.streaming ? (
              <button type="button" onClick={props.onStop} aria-label="Stop the reply" className={`${iconButton} bg-primary text-on-primary hover:opacity-90`}>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true" style={{ fontVariationSettings: '"FILL" 1' }}>stop</span>
              </button>
            ) : (
              <button type="button" onClick={props.onSend} disabled={!canSend} aria-label="Send message" className={`${iconButton} ${canSend ? "bg-gold text-ink hover:opacity-90" : "bg-sheet text-faint"}`}>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_upward</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
