import { auth } from "@/lib/auth";
import { fallbackTitle, generateTitle, streamChatResponse } from "@/services/ai/chat";
import {
  addChatMessage,
  createConversation,
  deleteChatMessage,
  getConversation,
  setAutoTitle,
  updateConversation,
} from "@/services/chat/conversations";
import { DEFAULT_CHAT_MODEL, IMAGE_MAX_CHARS, MAX_IMAGES, OCR_MAX_CHARS, THUMB_MAX_CHARS, findChatModel } from "@/lib/models";
import { stripImageNotes, withImageNotes } from "@/lib/image-notes";
import { MAX_DOCUMENT_CONTEXT_CHARS } from "@/lib/document-search";
import { readImages } from "@/services/ai/vision";
import type { ChatTurn } from "@/services/ai/chat";
import type { ImageAttachment, StreamingChunk } from "@/types/chat";
import { NextResponse } from "next/server";
import { z } from "zod";

// Two ways in:
//   { messages }                       stateless: stream a reply to this history (Research uses it)
//   { message | regenerate, conversationId? }
//                                      saved chat: the server stores the user message before
//                                      streaming and the reply when the stream ends (also the
//                                      partial reply when the user stops), so closing the page
//                                      mid-reply loses nothing. No conversationId starts one.
//   images (with message, saved chat only): shrunk in the browser to fit NIM's inline
//                                      limit; read once by the vision model into notes that
//                                      are saved in the user message (see services/ai/vision.ts).
const imageSchema = z.object({
  dataUrl: z
    .string()
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Images must be JPEG, PNG or WebP data URLs.")
    .max(IMAGE_MAX_CHARS, "Image too large: remove it and attach it again."),
  thumbUrl: z.string().regex(/^data:image\/(jpeg|png|webp);base64,/).max(THUMB_MAX_CHARS),
  name: z.string().trim().max(200).default("image"),
  // Text the browser read from the image (OCR): the fallback when NVIDIA can't read it.
  ocrText: z.string().max(OCR_MAX_CHARS).optional(),
  width: z.number().int().positive().max(10_000).optional(),
  height: z.number().int().positive().max(10_000).optional(),
});

const bodySchema = z
  .object({
    messages: z
      .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() }))
      .min(1)
      .optional(),
    conversationId: z.string().min(1).optional(),
    message: z.string().trim().max(20000).optional(),
    images: z.array(imageSchema).max(MAX_IMAGES).optional(),
    regenerate: z.boolean().optional(),
    model: z.string().optional(),
    mode: z.enum(["chat", "search"]).optional(),
    // Documents are read in the browser; only passages relevant to this message come here.
    documents: z
      .array(z.object({ name: z.string().trim().max(300), excerpt: z.string().max(MAX_DOCUMENT_CONTEXT_CHARS) }))
      .max(200)
      .optional(),
  })
  .refine((b) => b.messages || b.message || b.images?.length || (b.regenerate && b.conversationId), {
    message: "Send messages, a message, or regenerate with a conversationId.",
  })
  .refine((b) => (b.documents ?? []).reduce((n, d) => n + d.excerpt.length, 0) <= MAX_DOCUMENT_CONTEXT_CHARS, {
    message: "Too much document text in one message.",
  })
  .refine((b) => !b.images?.length || (!b.messages && !b.regenerate), {
    message: "Images can only be sent with a new message in a saved chat.",
  });

// Reading up to 20 images (four at a time) before the reply can take a while.
export const maxDuration = 300;

const sse = (chunk: StreamingChunk) => new TextEncoder().encode(`data: ${JSON.stringify(chunk)}\n\n`);

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    // Image and size problems get their own message (the user can act on it); anything else is a bad request.
    const issue = parsed.error.issues.find((i) => i.path[0] === "images" || i.code === "custom");
    return NextResponse.json({ error: issue ? issue.message : "Invalid body" }, { status: 400 });
  }
  const body = parsed.data;
  const images = body.images ?? [];
  if (!body.messages && !body.regenerate && !body.message && !images.length)
    return NextResponse.json({ error: "Empty message" }, { status: 400 });

  if (body.model && !findChatModel(body.model))
    return NextResponse.json({ error: `Unknown model: ${body.model}` }, { status: 400 });

  const documents = body.documents?.filter((d) => d.excerpt.trim());

  // ── Stateless (history in the request) ──────────────────────────────────────
  if (body.messages && !body.message && !body.regenerate && !images.length) {
    return stream(async (send) => {
      for await (const chunk of streamChatResponse({
        messages: body.messages!, model: body.model, mode: body.mode, documents, signal: req.signal,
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
  let history: ChatTurn[] = conversation.messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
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
  } else if (!images.length) {
    await addChatMessage(conversationId, "user", body.message!);
    history.push({ role: "user", content: body.message! });
  }

  return stream(async (send) => {
    send({ type: "meta", conversationId, model });

    if (images.length && !body.regenerate) {
      // Read the images first: their notes are part of the saved user message.
      const text = body.message?.trim() || (images.length > 1 ? "Explain these images." : "Explain this image.");
      send({ type: "status", content: images.length > 1 ? `Reading ${images.length} images…` : "Reading image…" });
      const read = await readImages(images, text, req.signal, (event) => {
        if ("retrying" in event) send({ type: "status", content: `${event.retrying}, trying again…` });
        else if (images.length > 1 && event.done < images.length) send({ type: "status", content: `Reading images… ${event.done} of ${images.length}` });
      });
      const content = withImageNotes(text, read.map((r, i) => ({ index: i + 1, name: r.name, notes: r.notes })));
      const attachments: ImageAttachment[] = images.map((img) => ({
        kind: "image", name: img.name, thumbUrl: img.thumbUrl, width: img.width, height: img.height,
      }));
      await addChatMessage(conversationId, "user", content, undefined, attachments);
      if (req.signal.aborted) return;
      // A model that sees images also gets the one image itself on this turn (history stays text,
      // so it is never uploaded again). With several images, the notes carry them.
      history.push(
        findChatModel(model)?.vision && images.length === 1 && read[0].ok
          ? { role: "user", content: [{ type: "text", text: content }, { type: "image_url", image_url: { url: images[0].dataUrl } }] }
          : { role: "user", content },
      );
      send({ type: "meta", conversationId, userContent: content });
      send({ type: "status", content: "" });
    }

    let reply = "";
    let failed = false;
    try {
      for await (const chunk of streamChatResponse({
        messages: history, model, mode: body.mode, documents, signal: req.signal,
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
      const first = history.find((m) => m.role === "user")?.content ?? "";
      const firstText = typeof first === "string" ? first : first.map((p) => (p.type === "text" ? p.text : "")).join("");
      const firstUser = stripImageNotes(firstText) || "A question about an image";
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
