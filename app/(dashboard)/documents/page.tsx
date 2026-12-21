"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type ChatMessage = { role: "user" | "assistant"; content: string };

type AnalyzeResult = {
  documentId: string;
  format: string;
  fileName: string;
  wordCount: number;
  overview: string;
};

export default function DocumentsPage() {
  const [doc, setDoc] = useState<AnalyzeResult | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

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
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/documents/analyze", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      setDoc(data as AnalyzeResult);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to analyze");
    } finally {
      setUploading(false);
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

    let assistant = "";

    try {
      const res = await fetch("/api/documents/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: doc.documentId, messages: history }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Chat failed");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const event of events) {
          if (!event.startsWith("data: ")) continue;
          const payload = JSON.parse(event.slice(6));
          if (payload.type === "text" && payload.content) {
            assistant += payload.content;
            const snapshot = assistant;
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last && last.role === "assistant") {
                next[next.length - 1] = { role: "assistant", content: snapshot };
              }
              return next;
            });
          } else if (payload.type === "error") {
            throw new Error(payload.content ?? "Error");
          }
        }
      }

      if (!assistant) throw new Error("Empty response");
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
                {uploading ? "Analyzing…" : "Choose a document"}
              </span>
              <span className="font-body text-body-md text-muted">
                PDF, DOCX or TXT — up to 20 MB
              </span>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.txt"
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
                  {doc.format} · {doc.wordCount.toLocaleString()} words
                </p>
              </div>
            </div>
            <div>
              <h2 className="font-label text-label-md text-muted uppercase tracking-wider mb-2">
                AI analysis
              </h2>
              <div className="text-body-lg text-ink whitespace-pre-wrap">
                {doc.overview}
              </div>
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
                  <p className="font-body text-body-lg text-ink whitespace-pre-wrap">
                    {m.content || (
                      <span className="text-muted animate-pulse">…</span>
                    )}
                  </p>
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