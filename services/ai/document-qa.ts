import { nvidia, DEFAULT_MODEL } from "@/lib/nvidia";
import type { StreamingChunk } from "@/types/chat";

// Safe in-memory context budget for document text.
const CONTEXT_BUDGET = 12000;

export type DocumentQAOptions = {
  documentText: string;
  question: string;
  model?: string;
};

export type AnalyzeDocumentOptions = {
  documentText: string;
  fileName: string;
  model?: string;
};

export type DocumentChatOptions = {
  documentText: string;
  messages: { role: "user" | "assistant"; content: string }[];
  model?: string;
};

/**
 * One-shot analysis of an uploaded document: what it is, what it covers,
 * and how the reader can make use of it.
 */
export async function analyzeDocument(
  options: AnalyzeDocumentOptions,
): Promise<string> {
  const context = truncate(options.documentText, CONTEXT_BUDGET);

  const completion = await nvidia.chat.completions.create({
    model: options.model ?? DEFAULT_MODEL,
    temperature: 0.3,
    stream: false,
    messages: [
      {
        role: "system",
        content:
          "You analyze uploaded documents for the user. Given the document text, " +
          "produce a practical analysis with these parts, using short markdown " +
          "headings: " +
          "1) **What this is** — document type, subject, intended audience. " +
          "2) **Key points** — the main arguments, data or structure, as a concise list. " +
          "3) **How to use it** — concrete ways the reader can act on or apply the document. " +
          "Base everything on the document itself. If part of the text is missing or " +
          "unclear, say so. Be concise and matter-of-fact; no hype, no filler.",
      },
      {
        role: "user",
        content: `File name: ${options.fileName}\n\nDocument text:\n---\n${context}\n---`,
      },
    ],
  });

  return (
    completion.choices[0]?.message?.content ??
    "I couldn't analyze this document."
  );
}

/**
 * Streaming chat about an uploaded document. The document text is provided
 * as system context; the conversation history drives the reply.
 */
export async function* streamDocumentChat(
  options: DocumentChatOptions,
): AsyncGenerator<StreamingChunk> {
  try {
    const context = truncate(options.documentText, CONTEXT_BUDGET);

    const completion = await nvidia.chat.completions.create({
      model: options.model ?? DEFAULT_MODEL,
      temperature: 0.3,
      stream: true,
      messages: [
        {
          role: "system",
          content:
            "You are helping the user understand an uploaded document. Answer " +
            "their questions using the document as primary context: explain what " +
            "it says, summarize sections, and suggest how to use or act on the " +
            "information. Quote short passages when helpful. If the answer is not " +
            "in the document, say so plainly and mark any general-knowledge " +
            "additions as such. Be concise and matter-of-fact.",
        },
        {
          role: "user",
          content: `Document text:\n---\n${context}\n---`,
        },
        ...options.messages.map((m) => ({
          role: m.role as "user" | "assistant",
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

/**
 * Single-question answer about a document (kept for non-streaming callers).
 */
export async function answerQuestionAboutDocument(
  options: DocumentQAOptions,
): Promise<string> {
  const context = truncate(options.documentText, CONTEXT_BUDGET);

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