"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

type ThreadMessage = {
  id: string;
  role: string;
  content: string;
  createdAt: string;
};

type TopicData = {
  id: string;
  title: string;
  summary: string | null;
  messages: ThreadMessage[];
};

export default function ResearchTopicPage() {
  const params = useParams<{ topicId: string }>();
  const topicId = params.topicId;
  const queryClient = useQueryClient();

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState(""); // live assistant reply while streaming
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const topic = useQuery({
    queryKey: ["research-topic", topicId],
    queryFn: async () => {
      const res = await api.get<{ topic: TopicData }>(
        `/research/topics/${topicId}`,
      );
      return res.data.topic;
    },
    enabled: Boolean(topicId),
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [topic.data, draft]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setError(null);
    setSending(true);
    setDraft("");

    // Local mirror of the thread so the request history is exact even while
    // the query cache is still stale.
    const history: { role: "user" | "assistant"; content: string }[] = [
      ...(topic.data?.messages ?? []).map((m) => ({
        role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: m.content,
      })),
      { role: "user" as const, content: text },
    ];

    let assistant = "";

    try {
      // 1. Persist the user message
      await api.post(`/research/topics/${topicId}/messages`, {
        role: "user",
        content: text,
      });

      // 2. Stream the assistant reply via the chat API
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
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const event of events) {
          if (!event.startsWith("data: ")) continue;
          const payload = JSON.parse(event.slice(6));
          if (payload.type === "text" && payload.content) {
            assistant += payload.content;
            setDraft(assistant);
          } else if (payload.type === "error") {
            throw new Error(payload.content ?? "Error");
          }
        }
      }

      if (!assistant) throw new Error("Empty response");

      // 3. Persist the assistant reply
      await api.post(`/research/topics/${topicId}/messages`, {
        role: "assistant",
        content: assistant,
      });

      queryClient.invalidateQueries({ queryKey: ["research-topic", topicId] });
      queryClient.invalidateQueries({ queryKey: ["research-topics"] });
    } catch {
      setError("Something went wrong. Your message may not have been saved.");
    } finally {
      setDraft("");
      setSending(false);
    }
  }, [input, sending, topic.data, topicId, queryClient]);

  return (
    <section className="flex flex-col gap-section h-full">
      <div className="flex items-center gap-gutter-sm">
        <Link
          href="/research"
          aria-label="Back to research topics"
          className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -ml-2 rounded-md text-ink hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            arrow_back
          </span>
        </Link>
        <h1 className="font-headline text-title-lg font-bold text-ink line-clamp-1">
          {topic.data?.title ?? "Research topic"}
        </h1>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-gutter-lg" aria-live="polite">
        {topic.isPending && (
          <p className="font-body text-body-md text-muted" role="status">
            Loading messages…
          </p>
        )}

        {topic.isError && (
          <div className="rounded-md border border-danger bg-danger-tint p-3 text-danger text-body-md" role="alert">
            Could not load this topic.{" "}
            <Link href="/research" className="underline">
              Back to topics
            </Link>
          </div>
        )}

        {topic.data?.messages.length === 0 && (
          <p className="font-body text-body-md text-muted text-pretty">
            No messages yet. Ask a question below to start the research.
          </p>
        )}

        {topic.data?.messages.map((m) => (
          <div key={m.id} className="flex flex-col">
            <p
              className={`font-label text-label-sm mb-1 ${
                m.role === "user" ? "text-right text-muted" : "text-research-teal"
              }`}
            >
              {m.role === "user" ? "You" : "Research"}
            </p>
            <div
              className={`max-w-[88%] rounded-md border p-3 ${
                m.role === "user"
                  ? "ml-auto bg-surface border-border"
                  : "mr-auto bg-research-tint border-transparent"
              }`}
            >
              <p className="font-body text-body-lg text-ink whitespace-pre-wrap">
                {m.content}
              </p>
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex flex-col">
            <p className="font-label text-label-sm mb-1 text-research-teal">
              Research
            </p>
            <div className="max-w-[88%] mr-auto rounded-md border border-transparent bg-research-tint p-3">
              {draft ? (
                <p className="font-body text-body-lg text-ink whitespace-pre-wrap">
                  {draft}
                </p>
              ) : (
                <span className="font-body text-body-lg text-muted animate-pulse">
                  …
                </span>
              )}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <p className="font-label text-label-sm text-danger" role="alert">
          {error}
        </p>
      )}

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
              // Enter sends, Shift+Enter adds a newline; isComposing guards
              // against sending mid-IME-composition.
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Ask about this topic"
            aria-label="Ask about this topic"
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
                : "bg-research-teal text-on-primary"
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              arrow_upward
            </span>
          </button>
        </div>
      </form>
    </section>
  );
}