import { nvidia, DEFAULT_MODEL } from "@/lib/nvidia";

export type DocumentQAOptions = {
  documentText: string;
  question: string;
  model?: string;
};

export async function answerQuestionAboutDocument(
  options: DocumentQAOptions,
): Promise<string> {
  const budget = 8000; // safe in-memory token-ish budget
  const context = truncate(options.documentText, budget);

  const completion = await nvidia.chat.completions.create({
    model: options.model ?? DEFAULT_MODEL,
    temperature: 0.2,
    stream: false,
    messages: [
      {
        role: "system",
        content:
          "You answer questions about an uploaded document using only its text. " +
          "If the answer is not in the document, say so plainly. " +
          "Quote short passages when helpful. Be concise and matter-of-fact.",
      },
      {
        role: "user",
        content: `Document text:\n---\n${context}\n---\n\nQuestion: ${options.question}`,
      },
    ],
  });

  return completion.choices[0]?.message?.content ?? "I couldn't find an answer.";
}

function truncate(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars).trim() + "…";
}