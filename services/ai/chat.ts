import { nvidia, DEFAULT_MODEL } from "@/lib/nvidia";
import { findChatModel } from "@/lib/models";
import { StreamingChunk } from "@/types/chat";

export type ChatMode = "chat" | "search";

export type ChatOptions = {
  messages: { role: string; content: string }[];
  model?: string;
  mode?: ChatMode;
  documentText?: string;
  temperature?: number;
  /** Stops the upstream request (the user pressed Stop or closed the page). */
  signal?: AbortSignal;
};

const SEARCH_SYSTEM_PROMPT =
  "You are in search mode. Answer in a precise, fact-first style: lead with " +
  "the direct answer, then supporting facts, dates, names and figures. Use " +
  "short structured lists where helpful. If you are unsure about a fact, say " +
  "so explicitly instead of guessing.";

const DOCUMENT_CONTEXT_BUDGET = 12000;

function buildSystemMessages(
  options: ChatOptions,
): { role: "system"; content: string }[] {
  const system: { role: "system"; content: string }[] = [];

  if (options.mode === "search") {
    system.push({ role: "system", content: SEARCH_SYSTEM_PROMPT });
  }

  if (options.documentText) {
    const context =
      options.documentText.length > DOCUMENT_CONTEXT_BUDGET
        ? options.documentText.slice(0, DOCUMENT_CONTEXT_BUDGET).trim() + "…"
        : options.documentText;
    system.push({
      role: "system",
      content:
        "The user has attached a document. Use it as primary context when " +
        "answering. Document text:\n---\n" +
        context +
        "\n---",
    });
  }

  return system;
}

export async function* streamChatResponse(
  options: ChatOptions,
): AsyncGenerator<StreamingChunk> {
  try {
    const model = options.model ?? DEFAULT_MODEL;
    // Catalog models carry their own sampling (and thinking switches); the
    // caller's temperature still wins when given.
    const extra = findChatModel(model)?.request ?? {};
    const completion = await nvidia.chat.completions.create({
      ...extra,
      model,
      temperature: options.temperature ?? (extra.temperature as number | undefined) ?? 0.7,
      stream: true,
      messages: [
        ...buildSystemMessages(options),
        ...options.messages.map((m) => ({
          role: m.role as "system" | "user" | "assistant",
          content: m.content,
        })),
      ],
    }, { signal: options.signal });

    for await (const chunk of completion) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        yield { type: "text", content: delta };
      }
    }

    yield { type: "done" };
  } catch (error) {
    if (options.signal?.aborted) return; // stopped on purpose: not an error
    yield {
      type: "error",
      content: error instanceof Error ? error.message : "AI error",
    };
  }
}

/**
 * A 3-6 word title for a new conversation, from its first exchange. One small
 * non-streamed call; falls back to the start of the first message.
 */
export async function generateTitle(firstMessage: string, reply: string): Promise<string> {
  const fallback = fallbackTitle(firstMessage);
  try {
    const extra = findChatModel(DEFAULT_MODEL)?.request ?? {};
    const res = await nvidia.chat.completions.create({
      ...extra,
      model: DEFAULT_MODEL,
      temperature: 0.3,
      max_tokens: 24,
      messages: [
        {
          role: "system",
          content:
            "Write a 3-6 word title for this conversation. Reply with the title only: no quotes, no trailing punctuation.",
        },
        { role: "user", content: `User: ${firstMessage.slice(0, 1500)}\n\nAssistant: ${reply.slice(0, 1500)}` },
      ],
    });
    const title = (res.choices[0]?.message?.content ?? "")
      .replace(/<think>[\s\S]*?<\/think>/g, "")
      .replace(/^["'\s#*]+|["'\s.*]+$/g, "")
      .split("\n")[0]
      .trim();
    const words = title.split(/\s+/).filter(Boolean).length;
    return title && words <= 10 && title.length <= 80 ? title : fallback;
  } catch {
    return fallback;
  }
}

export function fallbackTitle(firstMessage: string): string {
  const flat = firstMessage.replace(/\s+/g, " ").trim();
  return flat.length > 40 ? `${flat.slice(0, 40).trimEnd()}…` : flat || "New chat";
}
