"use client";

import { useCallback, useRef, useState } from "react";
import type { StreamingChunk } from "@/types/chat";

export type StreamHandlers = {
  onText?: (fullText: string, delta: string) => void;
  onMeta?: (chunk: StreamingChunk) => void;
  /** Progress before the reply starts ("Reading image…"); "" clears it. */
  onStatus?: (status: string) => void;
};

export type StreamResult = {
  text: string;
  /** Set when the request or the model failed. */
  error: string | null;
  /** The user pressed Stop. */
  aborted: boolean;
};

/**
 * Read an /api/chat SSE response: "data: {json}" events separated by a blank
 * line. A trailing incomplete event stays in the buffer until it completes.
 */
export async function readChatStream(res: Response, handlers: StreamHandlers = {}): Promise<{ text: string; error: string | null }> {
  if (!res.body) return { text: "", error: "No response body" };
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let error: string | null = null;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const event of events) {
      if (!event.startsWith("data: ")) continue;
      let chunk: StreamingChunk;
      try { chunk = JSON.parse(event.slice(6)); } catch { continue; }
      if (chunk.type === "text" && chunk.content) {
        text += chunk.content;
        handlers.onText?.(text, chunk.content);
      } else if (chunk.type === "meta") {
        handlers.onMeta?.(chunk);
      } else if (chunk.type === "status") {
        handlers.onStatus?.(chunk.content ?? "");
      } else if (chunk.type === "error") {
        error = chunk.content || "The model returned an error.";
      }
    }
  }
  return { text, error };
}

/**
 * POST to /api/chat and stream the reply. One stream at a time per hook;
 * stop() aborts it (the server keeps the partial reply of a saved chat).
 */
export function useChatStream() {
  const [streaming, setStreaming] = useState(false);
  const controller = useRef<AbortController | null>(null);

  const send = useCallback(async (body: Record<string, unknown>, handlers: StreamHandlers = {}): Promise<StreamResult> => {
    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    setStreaming(true);
    let text = "";
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ac.signal,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        return { text: "", error: data?.error ?? `Request failed (${res.status})`, aborted: false };
      }
      const r = await readChatStream(res, {
        ...handlers,
        onText: (full, delta) => { text = full; handlers.onText?.(full, delta); },
      });
      return { ...r, aborted: false };
    } catch (e) {
      if (ac.signal.aborted) return { text, error: null, aborted: true };
      return { text, error: e instanceof Error ? e.message : "Network error", aborted: false };
    } finally {
      if (controller.current === ac) {
        controller.current = null;
        setStreaming(false);
      }
    }
  }, []);

  const stop = useCallback(() => controller.current?.abort(), []);

  return { streaming, send, stop };
}
