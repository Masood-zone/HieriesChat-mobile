import { nvidia, DEFAULT_MODEL } from "@/lib/nvidia";
import { StreamingChunk } from "@/types/chat";

export type ChatOptions = {
  messages: { role: string; content: string }[];
  model?: string;
  temperature?: number;
};

export async function* streamChatResponse(
  options: ChatOptions,
): AsyncGenerator<StreamingChunk> {
  try {
    const completion = await nvidia.chat.completions.create({
      model: options.model ?? DEFAULT_MODEL,
      temperature: options.temperature ?? 0.7,
      stream: true,
      messages: options.messages.map((m) => ({
        role: m.role as "system" | "user" | "assistant",
        content: m.content,
      })),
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