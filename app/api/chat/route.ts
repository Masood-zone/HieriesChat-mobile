import { auth } from "@/lib/auth";
import { getDocument } from "@/services/ai/document-store";
import { fallbackTitle, generateTitle, streamChatResponse } from "@/services/ai/chat";
import {
  addChatMessage,
  createConversation,
  deleteChatMessage,
  getConversation,
  setAutoTitle,
  updateConversation,
} from "@/services/chat/conversations";
import { DEFAULT_CHAT_MODEL, findChatModel } from "@/lib/models";
import type { StreamingChunk } from "@/types/chat";
import { NextResponse } from "next/server";
import { z } from "zod";

// Two ways in:
//   { messages }                       stateless: stream a reply to this history (Research uses it)
//   { message | regenerate, conversationId? }
//                                      saved chat: the server stores the user message before
//                                      streaming and the reply when the stream ends (also the
//                                      partial reply when the user stops), so closing the page
//                                      mid-reply loses nothing. No conversationId starts one.
const bodySchema = z
  .object({
    messages: z
      .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() }))
      .min(1)
      .optional(),
    conversationId: z.string().min(1).optional(),
    message: z.string().trim().min(1).max(20000).optional(),
    regenerate: z.boolean().optional(),
    model: z.string().optional(),
    mode: z.enum(["chat", "search"]).optional(),
    documentId: z.string().optional(),
  })
  .refine((b) => b.messages || b.message || (b.regenerate && b.conversationId), {
    message: "Send messages, a message, or regenerate with a conversationId.",
  });

export const maxDuration = 60;

const sse = (chunk: StreamingChunk) => new TextEncoder().encode(`data: ${JSON.stringify(chunk)}\n\n`);

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  const body = parsed.data;

  if (body.model && !findChatModel(body.model))
    return NextResponse.json({ error: `Unknown model: ${body.model}` }, { status: 400 });

  // Resolve an attached document, if any.
  let documentText: string | undefined;
  if (body.documentId) {
    const doc = getDocument(body.documentId);
    if (!doc || doc.userId !== userId)
      return NextResponse.json({ error: "Document not found or expired" }, { status: 404 });
    documentText = doc.text;
  }

  // ── Stateless (history in the request) ──────────────────────────────────────
  if (body.messages && !body.message && !body.regenerate) {
    return stream(async (send) => {
      for await (const chunk of streamChatResponse({
        messages: body.messages!, model: body.model, mode: body.mode, documentText, signal: req.signal,
      })) send(chunk);
    });
  }

  // ── Saved conversation ──────────────────────────────────────────────────────
  let conversation = body.conversationId ? await getConversation(userId, body.conversationId) : null;
  if (body.conversationId && !conversation)
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  if (!conversation) conversation = await createConversation(userId, { model: body.model ?? DEFAULT_CHAT_MODEL });
  else if (body.model && body.model !== conversation.model)
    conversation = (await updateConversation(userId, conversation.id, { model: body.model })) ?? conversation;

  const conversationId = conversation.id;
  const model = findChatModel(conversation.model) ? conversation.model : DEFAULT_CHAT_MODEL;
  let history = conversation.messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
  const firstExchange = !conversation.messages.some((m) => m.role === "assistant");

  if (body.regenerate) {
    // Retry: drop the last reply (if any) and answer the last user message again.
    const last = conversation.messages.at(-1);
    if (last?.role === "assistant") {
      await deleteChatMessage(conversationId, last.id);
      history = history.slice(0, -1);
    }
    if (!history.length || history.at(-1)!.role !== "user")
      return NextResponse.json({ error: "Nothing to regenerate" }, { status: 400 });
  } else {
    await addChatMessage(conversationId, "user", body.message!);
    history.push({ role: "user", content: body.message! });
  }

  return stream(async (send) => {
    send({ type: "meta", conversationId, model });
    let reply = "";
    let failed = false;
    try {
      for await (const chunk of streamChatResponse({
        messages: history, model, mode: body.mode, documentText, signal: req.signal,
      })) {
        if (chunk.type === "text" && chunk.content) reply += chunk.content;
        if (chunk.type === "error") failed = true;
        send(chunk);
      }
    } finally {
      // Saved even when the user stopped the reply part-way (the partial text is kept).
      if (reply.trim()) await addChatMessage(conversationId, "assistant", reply, model);
    }
    if (firstExchange && reply.trim() && !failed && !req.signal.aborted) {
      const firstUser = history.find((m) => m.role === "user")?.content ?? "";
      const title = await generateTitle(firstUser, reply).catch(() => fallbackTitle(firstUser));
      await setAutoTitle(conversationId, title);
      send({ type: "meta", conversationId, title });
    }
  });
}

/** An SSE response whose body is written by `run`; errors become an error event. */
function stream(run: (send: (chunk: StreamingChunk) => void) => Promise<void>) {
  const body = new ReadableStream({
    async start(controller) {
      let open = true;
      const send = (chunk: StreamingChunk) => {
        if (!open) return;
        try { controller.enqueue(sse(chunk)); } catch { open = false; }
      };
      try {
        await run(send);
      } catch (error) {
        send({ type: "error", content: error instanceof Error ? error.message : String(error) });
      } finally {
        if (open) { open = false; try { controller.close(); } catch { /* already closed */ } }
      }
    },
  });
  return new NextResponse(body, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
  });
}
