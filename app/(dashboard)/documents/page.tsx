"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readChatStream } from "@/hooks/useChatStream";
import { Markdown } from "@/components/chat/markdown";
import { DOCUMENT_ACCEPT, formatBytes, readDocument, type ReadDocument } from "@/lib/document-reader";
import { overviewExcerpt, passageBudget, selectPassages } from "@/lib/document-search";

type ChatMessage = { role: "user" | "assistant"; content: string };

// The document is read on this device and kept in memory: nothing is uploaded.
// The analysis gets a spread of the text, and each question only the passages it needs.
type AnalyzeResult = {
  doc: ReadDocument;
  format: string;
  fileName: string;
  wordCount: number;
  overview: string;
};

export default function DocumentsPage() {
  const [doc, setDoc] = useState<AnalyzeResult | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const messagesRef = useRef<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, sending]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;

    setUploading(true);
    setUploadError(null);
    setDoc(null);
    setMessages([]);
    setChatError(null);

    try {
      setProgress("Reading…");
      const read = await readDocument(file, (p) => setProgress(`Reading… ${Math.round(p * 100)}%`));
      setProgress("Analyzing…");
      const res = await fetch("/api/documents/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: read.name, excerpt: overviewExcerpt(read.text, 16_000), wordCount: read.words }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Analysis failed");
      setDoc({ doc: read, format: read.format, fileName: read.name, wordCount: read.words, overview: data.overview });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to analyze");
    } finally {
      setUploading(false);
      setProgress(null);
    }
  }

  function resetSession() {
    setDoc(null);
    setMessages([]);
    setInput("");
    setChatError(null);
    setUploadError(null);
  }

  const handleSend = useCallback(async () => {
    const userText = input.trim();
    if (!userText || sending || !doc) return;
    setInput("");
    setChatError(null);

    const history: ChatMessage[] = [
      ...messagesRef.current,
      { role: "user", content: userText },
    ];
    setMessages([...history, { role: "assistant", content: "" }]);
    setSending(true);

    try {
      const res = await fetch("/api/documents/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: doc.fileName,
          excerpt: selectPassages([doc.doc], userText, passageBudget())[0]?.excerpt ?? overviewExcerpt(doc.doc.text, 16_000),
          messages: history,
        }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Chat failed");
      }

      const result = await readChatStream(res, {
        onText: (full) => {
          setMessages((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            if (last && last.role === "assistant") {
              next[next.length - 1] = { role: "assistant", content: full };
            }
            return next;
          });
        },
      });
      if (result.error) throw new Error(result.error);
      if (!result.text) throw new Error("Empty response");
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Something went wrong.");
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === "assistant" && !last.content) {
          return prev.slice(0, -1);
        }
        return prev;
      });
    } finally {
      setSending(false);
    }
  }, [input, sending, doc]);

  return (
    <section className="flex flex-col gap-section h-full">
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg text-ink">Documents</h1>
        {doc && (
          <button
            type="button"
            onClick={resetSession}
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-md border border-border bg-surface text-ink font-label text-label-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            New document
          </button>
        )}
      </div>

      {!doc && (
        <>
          <p className="font-body text-body-lg text-muted">
            Upload a PDF, DOCX or TXT and the AI will analyze what is inside —
            what it covers, its key points, and how you can use it — then you
            can chat about it. Parsed in memory only; nothing is stored.
          </p>

          <div className="flex flex-col gap-gutter-sm">
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-gutter-xs min-h-[120px] rounded-md border border-dashed border-border bg-surface text-ink hover:bg-gold-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[28px] text-gold-text" aria-hidden="true">
                {uploading ? "progress_activity" : "upload_file"}
              </span>
              <span className="font-label text-label-lg">
                {uploading ? progress ?? "Analyzing…" : "Choose a document"}
              </span>
              <span className="font-body text-body-md text-muted">
                PDF, DOCX or text. Read on your device, any size
              </span>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept={DOCUMENT_ACCEPT}
              className="hidden"
              onChange={handleFile}
            />
          </div>

          {uploadError && (
            <div
              className="rounded-md border border-danger bg-danger-tint p-3 text-danger text-body-md"
              role="alert"
            >
              {uploadError}
            </div>
          )}
        </>
      )}

      {doc && (
        <>
          {/* Document card + AI analysis */}
          <div className="rounded-md border border-border bg-surface p-4 flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-[22px] text-gold-text" aria-hidden="true">
                description
              </span>
              <div className="min-w-0">
                <p className="font-label text-label-md text-ink truncate">{doc.fileName}</p>
                <p className="font-mono text-mono-sm text-muted uppercase">
                  {doc.format} · {formatBytes(doc.doc.size)} · {doc.wordCount.toLocaleString()} words
                </p>
              </div>
            </div>
            <div>
              <h2 className="font-label text-label-md text-muted uppercase tracking-wider mb-2">
                AI analysis
              </h2>
              <Markdown text={doc.overview} />
            </div>
          </div>

          {/* Chat thread */}
          <div className="flex-1 min-h-0 overflow-y-auto space-y-gutter-lg" aria-live="polite">
            {messages.length === 0 && (
              <p className="font-body text-body-md text-muted text-pretty">
                Ask anything about this document — what it means, what to do
                with it, or how to apply it.
              </p>
            )}
            {messages.map((m, i) => (
              <div key={i} className="flex flex-col">
                <p
                  className={`font-label text-label-sm mb-1 ${
                    m.role === "user" ? "text-right text-muted" : "text-gold-text"
                  }`}
                >
                  {m.role === "user" ? "You" : "Assistant"}
                </p>
                <div
                  className={`max-w-[88%] rounded-md border p-3 ${
                    m.role === "user"
                      ? "ml-auto bg-surface border-border"
                      : "mr-auto bg-gold-tint border-transparent"
                  }`}
                >
                  {m.role === "user" ? (
                    <p className="font-body text-body-lg text-ink whitespace-pre-wrap">
                      {m.content}
                    </p>
                  ) : m.content ? (
                    <Markdown text={m.content} />
                  ) : (
                    <span className="text-muted animate-pulse">…</span>
                  )}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {chatError && (
            <p className="font-label text-label-sm text-danger" role="alert">
              {chatError}
            </p>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="sticky bottom-0 z-20 bg-background pt-2 pb-1"
          >
            <div className="rounded-lg border border-border bg-surface p-2 flex items-end gap-gutter-sm">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Ask about this document"
                aria-label="Ask about this document"
                disabled={sending}
                className="flex-1 min-w-0 min-h-[44px] py-2.5 px-2 border-0 bg-transparent text-ink placeholder:text-faint font-body text-body-lg resize-none focus:ring-0 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className={`inline-flex items-center justify-center w-[44px] h-[44px] rounded-full shrink-0 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                  sending || !input.trim()
                    ? "text-faint"
                    : "bg-primary text-on-primary"
                }`}
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  arrow_upward
                </span>
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}