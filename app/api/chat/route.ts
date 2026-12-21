import { auth } from "@/lib/auth";
import { getDocument } from "@/services/ai/document-store";
import { streamChatResponse } from "@/services/ai/chat";
import { NextResponse } from "next/server";
import { z } from "zod";

const bodySchema = z.object({
  messages: z
    .array(
      z.object({ role: z.enum(["user", "assistant"]), content: z.string() }),
    )
    .min(1),
  model: z.string().optional(),
  mode: z.enum(["chat", "search"]).optional(),
  documentId: z.string().optional(),
});

export const maxDuration = 60;

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  // Resolve an attached document, if any.
  let documentText: string | undefined;
  if (parsed.data.documentId) {
    const doc = getDocument(parsed.data.documentId);
    if (!doc || doc.userId !== session.user.id)
      return NextResponse.json(
        { error: "Document not found or expired" },
        { status: 404 },
      );
    documentText = doc.text;
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of streamChatResponse({
          messages: parsed.data.messages,
          model: parsed.data.model,
          mode: parsed.data.mode,
          documentText,
        })) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
        }
      } catch (error) {
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "error", content: String(error) })}\n\n`,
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