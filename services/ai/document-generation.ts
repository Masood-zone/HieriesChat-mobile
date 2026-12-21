import { nvidia, DEFAULT_MODEL } from "@/lib/nvidia";

export type GenerateDocumentOptions = {
  topic: string;
  model?: string;
};

/**
 * Generates the markdown content for a single professional document.
 * Export/format conversion (docx, pdf, txt) happens in services/export.
 */
export async function generateDocumentContent(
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
          "You generate professional, well-structured documents in markdown. " +
          "Start with a single '# ' title heading, then use '## ' section headings, " +
          "short paragraphs, and '- ' bullet lists where they aid clarity. " +
          "Tone: professional, precise, no hype, no exclamation marks, no filler " +
          "intro like 'Here is your document'. Return only the document content, " +
          "starting with the title heading.",
      },
      {
        role: "user",
        content: `Write a professional document about: ${options.topic}`,
      },
    ],
  });

  return completion.choices[0]?.message?.content ?? "";
}