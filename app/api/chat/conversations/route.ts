import { auth } from "@/lib/auth";
import { createConversation, listConversations } from "@/services/chat/conversations";
import { DEFAULT_CHAT_MODEL, findChatModel } from "@/lib/models";
import { NextResponse } from "next/server";
import { z } from "zod";

const createSchema = z.object({
  model: z.string().optional(),
  title: z.string().trim().min(1).max(200).optional(),
});

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const conversations = await listConversations(session.user.id);
  return NextResponse.json({ conversations });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  if (parsed.data.model && !findChatModel(parsed.data.model))
    return NextResponse.json({ error: `Unknown model: ${parsed.data.model}` }, { status: 400 });

  const conversation = await createConversation(session.user.id, {
    model: parsed.data.model ?? DEFAULT_CHAT_MODEL,
    title: parsed.data.title,
  });
  return NextResponse.json({ conversation }, { status: 201 });
}
