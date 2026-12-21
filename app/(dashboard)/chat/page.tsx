"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type ChatMessage = { role: "user" | "assistant"; content: string };

export default function ChatPage() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);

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

  const handleSend = useCallback(async () => {
    const userText = input.trim();
    if (!userText || streaming) return;
    setInput("");

    const history: ChatMessage[] = [
      ...messagesRef.current,
      { role: "user", content: userText },
    ];
    setMessages([...history, { role: "assistant", content: "" }]);
    setStreaming(true);

    // Accumulated assistant text lives in a local variable, never mutated in
    // state directly — state is only ever replaced via functional updates.
    let assistant = "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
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
  }, [input, streaming]);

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
        <div className="rounded-lg border border-border bg-surface p-3 flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-muted hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                search
              </span>
              <span className="sr-only">Search mode</span>
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-muted hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                auto_stories
              </span>
              <span className="sr-only">Research mode</span>
            </button>
          </div>

          <div className="flex items-end gap-gutter-sm">
            <button
              type="button"
              aria-label="Attach file"
              disabled={streaming}
              className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full ${streaming ? "text-faint" : "text-muted"} hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold shrink-0`}
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                add
              </span>
            </button>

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
              disabled={streaming}
              className="flex-1 min-w-0 min-h-[44px] py-2.5 px-1 border-0 bg-transparent text-ink placeholder:text-faint font-body text-body-lg resize-none focus:ring-0 focus:outline-none"
            />

            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={streaming || !input.trim()}
              aria-label="Send message"
              className={`inline-flex items-center justify-center w-[44px] h-[44px] rounded-full ${streaming || !input.trim() ? "text-faint" : "bg-primary text-on-primary"} hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold shrink-0`}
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