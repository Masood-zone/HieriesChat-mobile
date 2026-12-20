import { nvidia, DEFAULT_MODEL } from "@/lib/nvidia";

export type GenerateDocumentOptions = {
  topic: string;
  format: "md" | "txt";
  model?: string;
};

export async function generateDocument(
  options: GenerateDocumentOptions,
): Promise<string> {
  const completion = await nvidia.chat.completions.create({
    model: options.model ?? DEFAULT_MODEL,
    temperature: 0.5,
    stream: false,
    messages: [
      {
        role: "system",
        content:
          "You generate clean, well-structured documents in plain text/markdown. " +
          "No hype, no exclamation marks, no filler intro like 'Here is your document'. " +
          "Return only the document content.",
      },
      {
        role: "user",
        content: `Write a ${options.format.toUpperCase()} document about: ${options.topic}`,
      },
    ],
  });

  return completion.choices[0]?.message?.content ?? "";
}