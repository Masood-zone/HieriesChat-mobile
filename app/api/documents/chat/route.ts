import { auth } from "@/lib/auth";
import { streamDocumentChat } from "@/services/ai/document-qa";
import { MAX_DOCUMENT_CONTEXT_CHARS } from "@/lib/document-search";
import { NextResponse } from "next/server";
import { z } from "zod";

// The browser holds the document and sends the passages relevant to the latest question.
const bodySchema = z.object({
  fileName: z.string().trim().min(1).max(300),
  excerpt: z.string().min(1).max(MAX_DOCUMENT_CONTEXT_CHARS),
  messages: z
    .array(
      z.object({ role: z.enum(["user", "assistant"]), content: z.string() }),
    )
    .min(1)
    .max(40),
});

export const maxDuration = 60;

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of streamDocumentChat({
          fileName: parsed.data.fileName,
          excerpt: parsed.data.excerpt,
          messages: parsed.data.messages,
          signal: req.signal,
        })) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
        }
      } catch (error) {
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "error",
              content: error instanceof Error ? error.message : String(error),
            })}\n\n`,
          ),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}