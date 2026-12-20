"use client";

import { useState, useCallback } from "react";

export default function ChatPage() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: string; content: string }[]>(
    [],
  );
  const [streaming, setStreaming] = useState(false);

  const handleSend = useCallback(async () => {
    if (!input.trim() || streaming) return;
    const userText = input;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: userText }]);
    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, { role: "user", content: userText }],
        }),
      });
      if (!res.ok || !res.body) throw new Error("Chat failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let assistant = "";

      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunkText = decoder.decode(value, { stream: true });
        for (const line of chunkText.split("\n\n")) {
          if (!line.startsWith("data: ")) continue;
          const payload = JSON.parse(line.slice(6));
          if (payload.type === "text" && payload.content) {
            assistant += payload.content;
            setMessages((prev) => {
              const last = prev[prev.length - 1];
              if (last?.role === "assistant") last.content = assistant;
              return prev;
            });
          } else if (payload.type === "error") {
            throw new Error(payload.content ?? "Error");
          }
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Something went wrong. Try again." },
      ]);
    } finally {
      setStreaming(false);
    }
  }, [input, messages, streaming]);

  return (
    <section className="flex flex-col gap-section h-full">
      <main className="flex-1 overflow-y-auto px-2 space-y-gutter-lg">
        {messages.map((m, i) => (
          <div key={i} className="flex flex-col gap-gutter-xs">
            <div
              className={`max-w-[88%] ${
                m.role === "user" ? "ml-auto text-right" : "mr-auto"
              }`}
            >
              <p
                className={`font-body text-body-lg ${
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
      </main>

      <footer className="sticky bottom-0 z-20 bg-background px-page-margin pt-2 pb-6">
        <div className="rounded-lg border border-border bg-surface p-3 flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-muted hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                public
              </span>
              <span className="sr-only">Search mode</span>
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-muted hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                science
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
              disabled={streaming}
              className="flex-1 min-w-0 min-h-[44px] py-2.5 px-1 border-0 bg-transparent text-ink placeholder:text-faint font-body text-body-lg resize-none focus:ring-0 focus:outline-none"
            />

            <button
              type="button"
              onClick={handleSend}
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
