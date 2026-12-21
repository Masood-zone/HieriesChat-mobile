import { nvidia, DEFAULT_MODEL } from "@/lib/nvidia";
import { findChatModel } from "@/lib/models";
import { hasImageNotes } from "@/lib/image-notes";
import type { Passage } from "@/lib/document-search";
import { StreamingChunk } from "@/types/chat";
import type { ChatCompletionContentPart } from "openai/resources/chat/completions";

export type ChatMode = "chat" | "search";

/** A user turn may carry image parts (only the current turn, and only for a vision model). */
export type ChatTurn = { role: string; content: string | ChatCompletionContentPart[] };

export type ChatOptions = {
  messages: ChatTurn[];
  model?: string;
  mode?: ChatMode;
  /** Passages of the user's documents relevant to this message (picked in the browser). */
  documents?: Passage[];
  temperature?: number;
  /** Stops the upstream request (the user pressed Stop or closed the page). */
  signal?: AbortSignal;
};

const SEARCH_SYSTEM_PROMPT =
  "You are in search mode. Answer in a precise, fact-first style: lead with " +
  "the direct answer, then supporting facts, dates, names and figures. Use " +
  "short structured lists where helpful. If you are unsure about a fact, say " +
  "so explicitly instead of guessing.";

const IMAGE_NOTES_PROMPT =
  "Some user messages contain <image-notes> blocks: notes a vision model " +
  "wrote from an image the user attached. Treat them as what the image " +
  "shows (the user sees the image, not the notes, so don't mention the " +
  "notes themselves). If the notes mark something [unclear] or seem " +
  "incomplete, say so rather than guessing. If a block says the image " +
  "could not be read, tell the user in one short sentence that you couldn't " +
  "see it this time and to send it again in a minute; don't invent its " +
  "contents. If a block holds only text read from the image, work from that " +
  "text and mention that diagrams or pictures weren't described. When the user's question is " +
  "about a problem in the image, teach: explain the steps and the concepts.";

const textOf = (c: ChatTurn["content"]) =>
  typeof c === "string" ? c : c.map((p) => (p.type === "text" ? p.text : "")).join("\n");

function buildSystemMessages(
  options: ChatOptions,
): { role: "system"; content: string }[] {
  const system: { role: "system"; content: string }[] = [];

  if (options.mode === "search") {
    system.push({ role: "system", content: SEARCH_SYSTEM_PROMPT });
  }

  if (options.messages.some((m) => m.role === "user" && hasImageNotes(textOf(m.content)))) {
    system.push({ role: "system", content: IMAGE_NOTES_PROMPT });
  }

  if (options.documents?.length) {
    const many = options.documents.length > 1;
    system.push({
      role: "system",
      content:
        `The user has attached ${many ? `${options.documents.length} documents` : "a document"}. ` +
        "Below are the passages most relevant to their latest message ([…] marks " +
        "skipped text). Use them as primary context and name the document you " +
        "draw on. If the answer isn't in these passages, say so rather than guessing.\n\n" +
        options.documents.map((d) => `<document name="${d.name.replace(/["<>\n]/g, " ")}">\n${d.excerpt}\n</document>`).join("\n\n"),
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
        ...options.messages.map((m) =>
          m.role === "user"
            ? { role: "user" as const, content: m.content }
            : { role: m.role as "system" | "assistant", content: textOf(m.content) },
        ),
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
