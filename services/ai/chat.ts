import { nvidia, DEFAULT_MODEL } from "@/lib/nvidia";
import { StreamingChunk } from "@/types/chat";

export type ChatMode = "chat" | "search";

export type ChatOptions = {
  messages: { role: string; content: string }[];
  model?: string;
  mode?: ChatMode;
  documentText?: string;
  temperature?: number;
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
    const completion = await nvidia.chat.completions.create({
      model: options.model ?? DEFAULT_MODEL,
      temperature: options.temperature ?? 0.7,
      stream: true,
      messages: [
        ...buildSystemMessages(options),
        ...options.messages.map((m) => ({
          role: m.role as "system" | "user" | "assistant",
          content: m.content,
        })),
      ],
    });

    for await (const chunk of completion) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        yield { type: "text", content: delta };
      }
    }

    yield { type: "done" };
  } catch (error) {
    yield {
      type: "error",
      content: error instanceof Error ? error.message : "AI error",
    };
  }
}