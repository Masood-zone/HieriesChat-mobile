import { nvidia, DEFAULT_MODEL } from "@/lib/nvidia";
import { truncateText } from "@/lib/utils";
import { MAX_DOCUMENT_CONTEXT_CHARS } from "@/lib/document-search";
import type { StreamingChunk } from "@/types/chat";

// Documents are read in the browser (lib/document-reader.ts); these functions
// get only an excerpt: a spread of the whole document for the analysis, and the
// passages relevant to the question for chat (lib/document-search.ts).

export type AnalyzeDocumentOptions = {
  /** Start of the document plus samples from throughout it. */
  excerpt: string;
  fileName: string;
  wordCount?: number;
  model?: string;
};

export type DocumentChatOptions = {
  fileName: string;
  /** The passages relevant to the latest question. */
  excerpt: string;
  messages: { role: "user" | "assistant"; content: string }[];
  model?: string;
  /** Stops the upstream request (the user stopped or closed the page). */
  signal?: AbortSignal;
};

/**
 * One-shot analysis of a document: what it is, what it covers,
 * and how the reader can make use of it.
 */
export async function analyzeDocument(
  options: AnalyzeDocumentOptions,
): Promise<string> {
  const context = truncateText(options.excerpt, MAX_DOCUMENT_CONTEXT_CHARS);
  const size = options.wordCount ? ` (${options.wordCount.toLocaleString("en")} words in total)` : "";

  const completion = await nvidia.chat.completions.create({
    model: options.model ?? DEFAULT_MODEL,
    temperature: 0.3,
    stream: false,
    messages: [
      {
        role: "system",
        content:
          "You analyze documents for the user. Given the document text (for a " +
          "long document: its start plus samples from throughout, with […] " +
          "marking skipped text), produce a practical analysis with these parts, " +
          "using short markdown headings: " +
          "1) **What this is** — document type, subject, intended audience. " +
          "2) **Key points** — the main arguments, data or structure, as a concise list. " +
          "3) **How to use it** — concrete ways the reader can act on or apply the document. " +
          "Base everything on the document itself. If part of the text is missing or " +
          "unclear, say so. Be concise and matter-of-fact; no hype, no filler.",
      },
      {
        role: "user",
        content: `File name: ${options.fileName}${size}\n\nDocument text:\n---\n${context}\n---`,
      },
    ],
  });

  return (
    completion.choices[0]?.message?.content ??
    "I couldn't analyze this document."
  );
}

/**
 * Streaming chat about a document. The relevant passages are provided as
 * context; the conversation history drives the reply.
 */
export async function* streamDocumentChat(
  options: DocumentChatOptions,
): AsyncGenerator<StreamingChunk> {
  try {
    const context = truncateText(options.excerpt, MAX_DOCUMENT_CONTEXT_CHARS);

    const completion = await nvidia.chat.completions.create(
      {
        model: options.model ?? DEFAULT_MODEL,
        temperature: 0.3,
        stream: true,
        messages: [
          {
            role: "system",
            content:
              "You are helping the user understand a document. Answer " +
              "their questions using the document as primary context: explain what " +
              "it says, summarize sections, and suggest how to use or act on the " +
              "information. Quote short passages when helpful. You are given the " +
              "passages most relevant to the latest question ([…] marks skipped " +
              "text). If the answer is not in them, say so plainly and mark any " +
              "general-knowledge additions as such. Be concise and matter-of-fact.",
          },
          {
            role: "user",
            content: `Document: ${options.fileName}\n\nRelevant passages:\n---\n${context}\n---`,
          },
          ...options.messages.map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          })),
        ],
      },
      { signal: options.signal },
    );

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
