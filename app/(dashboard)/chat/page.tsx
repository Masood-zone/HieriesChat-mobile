"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

type ChatMessage = { role: "user" | "assistant"; content: string };

type Attachment = { documentId: string; fileName: string };

export default function ChatPage() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);

  // Mode toggles
  const [searchMode, setSearchMode] = useState(false);
  const [researchMode, setResearchMode] = useState(false);

  // Attached document (uploaded via the attach button)
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Research topics saved after a reply, keyed by assistant message index
  const [savedTopics, setSavedTopics] = useState<Record<number, string>>({});

  // Ref mirrors the message list so handleSend never reads a stale closure
  // (the previous version captured `messages` at render time and rebuilt the
  // request body from it, which dropped or duplicated messages mid-stream).
  const messagesRef = useRef<ChatMessage[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;

    setUploadingDoc(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/documents/analyze", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      setAttachment({ documentId: data.documentId, fileName: data.fileName });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not attach this file.",
      );
    } finally {
      setUploadingDoc(false);
    }
  }

  /**
   * When research mode is on, persist the exchange as a research topic so it
   * shows up under /research. Failures here never break the chat itself.
   */
  async function saveToResearch(
    assistantIndex: number,
    firstUserMessage: string,
    assistantReply: string,
  ) {
    try {
      const title = firstUserMessage.slice(0, 80);
      const createRes = await fetch("/api/research/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!createRes.ok) throw new Error("Topic create failed");
      const { topic } = await createRes.json();

      const headers = { "Content-Type": "application/json" };
      await fetch(`/api/research/topics/${topic.id}/messages`, {
        method: "POST",
        headers,
        body: JSON.stringify({ role: "user", content: firstUserMessage }),
      });
      await fetch(`/api/research/topics/${topic.id}/messages`, {
        method: "POST",
        headers,
        body: JSON.stringify({ role: "assistant", content: assistantReply }),
      });

      setSavedTopics((prev) => ({ ...prev, [assistantIndex]: topic.id }));
    } catch (err) {
      console.error("Failed to save to research:", err);
    }
  }

  const handleSend = useCallback(async () => {
    const userText = input.trim();
    if (!userText || streaming || uploadingDoc) return;
    setInput("");

    const history: ChatMessage[] = [
      ...messagesRef.current,
      { role: "user", content: userText },
    ];
    setMessages([...history, { role: "assistant", content: "" }]);
    setStreaming(true);

    // Index of the assistant placeholder message (for the research chip) and
    // the first user message in this conversation (research topic title).
    const assistantIndex = history.length;
    const firstUserMessage = history.find((m) => m.role === "user")?.content ?? userText;

    // Accumulated assistant text lives in a local variable, never mutated in
    // state directly — state is only ever replaced via functional updates.
    let assistant = "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history,
          ...(searchMode ? { mode: "search" } : {}),
          ...(attachment ? { documentId: attachment.documentId } : {}),
        }),
      });
      if (!res.ok || !res.body) throw new Error("Chat failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // SSE events are separated by a blank line; keep any trailing
        // incomplete event in the buffer until its terminator arrives.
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

      if (researchMode) {
        await saveToResearch(assistantIndex, firstUserMessage, assistant);
      }
    } catch {
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        const fallback: ChatMessage = {
          role: "assistant",
          content: assistant || "Something went wrong. Try again.",
        };
        if (last && last.role === "assistant") {
          // Replace the placeholder instead of adding a duplicate bubble
          return [...prev.slice(0, -1), fallback];
        }
        return [...prev, fallback];
      });
    } finally {
      setStreaming(false);
    }
  }, [input, streaming, uploadingDoc, searchMode, researchMode, attachment]);

  const toggleClass = (active: boolean) =>
    `inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold shrink-0 ${
      active ? "bg-gold-tint text-gold-text" : "text-muted hover:bg-sheet"
    }`;

  return (
    <section className="flex flex-col gap-section h-full">
      <main className="flex-1 min-h-0 overflow-y-auto space-y-gutter-lg">
        {messages.map((m, i) => (
          <div key={i} className="flex flex-col gap-gutter-xs">
            <div
              className={`max-w-[88%] ${
                m.role === "user" ? "ml-auto text-right" : "mr-auto"
              }`}
            >
              <p
                className={`font-body text-body-lg whitespace-pre-wrap ${
                  m.role === "user" ? "text-ink" : "text-on-background"
                }`}
              >
                {m.content}
              </p>
            </div>
            {m.role === "assistant" && savedTopics[i] && (
              <Link
                href={`/research/${savedTopics[i]}`}
                className="mr-auto inline-flex items-center gap-1 font-label text-label-sm text-gold-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded"
              >
                Saved to research
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            )}
          </div>
        ))}
        {streaming && (
          <div className="flex justify-start">
            <span className="font-body text-body-lg text-muted animate-pulse">
              …
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </main>

      <footer className="sticky bottom-0 z-20 bg-background pt-2 pb-1">
        {/* Attachment chip */}
        {(attachment || uploadError) && (
          <div className="mb-2 flex flex-col gap-1">
            {attachment && (
              <div className="inline-flex items-center gap-2 self-start rounded-full border border-border bg-surface pl-3 pr-1 py-1">
                <span className="material-symbols-outlined text-[16px] text-gold-text" aria-hidden="true">
                  description
                </span>
                <span className="font-label text-label-sm text-ink truncate max-w-[200px]">
                  {attachment.fileName}
                </span>
                <button
                  type="button"
                  aria-label="Remove attachment"
                  onClick={() => setAttachment(null)}
                  className="inline-flex items-center justify-center w-[28px] h-[28px] rounded-full text-muted hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            )}
            {uploadError && (
              <p className="font-label text-label-sm text-danger" role="alert">
                {uploadError}
              </p>
            )}
          </div>
        )}

        <div className="rounded-lg border border-border bg-surface p-3 flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setSearchMode((v) => !v)}
              aria-pressed={searchMode}
              className={toggleClass(searchMode)}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                search
              </span>
              <span className="sr-only">Search mode</span>
            </button>
            <button
              type="button"
              onClick={() => setResearchMode((v) => !v)}
              aria-pressed={researchMode}
              className={toggleClass(researchMode)}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                auto_stories
              </span>
              <span className="sr-only">Research mode</span>
            </button>
            {searchMode && (
              <span className="font-label text-label-sm text-gold-text">
                Search mode on
              </span>
            )}
            {researchMode && (
              <span className="font-label text-label-sm text-gold-text">
                Replies save to Research
              </span>
            )}
          </div>

          <div className="flex items-end gap-gutter-sm">
            <button
              type="button"
              aria-label="Attach file"
              disabled={streaming || uploadingDoc}
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full ${streaming || uploadingDoc ? "text-faint" : "text-muted"} hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold shrink-0`}
            >
              <span className={`material-symbols-outlined text-[22px] ${uploadingDoc ? "animate-spin" : ""}`} aria-hidden="true">
                {uploadingDoc ? "progress_activity" : "add"}
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              className="hidden"
              onChange={handleFile}
            />

            <textarea
              rows={1}
              placeholder="Message HieriesChat"
              aria-label="Message HieriesChat"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends, Shift+Enter adds a newline. isComposing guards
                // against sending mid-IME-composition (e.g. non-Latin input).
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              disabled={streaming || uploadingDoc}
              className="flex-1 min-w-0 min-h-[44px] py-2.5 px-1 border-0 bg-transparent text-ink placeholder:text-faint font-body text-body-lg resize-none focus:ring-0 focus:outline-none"
            />

            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={streaming || uploadingDoc || !input.trim()}
              aria-label="Send message"
              className={`inline-flex items-center justify-center w-[44px] h-[44px] rounded-full ${streaming || uploadingDoc || !input.trim() ? "text-faint" : "bg-primary text-on-primary"} hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold shrink-0`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                arrow_upward
              </span>
            </button>
          </div>
        </div>
      </footer>
    </section>
  );
}