import { auth } from "@/lib/auth";
import { deleteConversation, getConversation, updateConversation } from "@/services/chat/conversations";
import { findChatModel } from "@/lib/models";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    model: z.string().optional(),
  })
  .refine((b) => b.title !== undefined || b.model !== undefined, { message: "Nothing to change" });

export async function GET(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const conversation = await getConversation(session.user.id, id);
  if (!conversation) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ conversation });
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  if (parsed.data.model && !findChatModel(parsed.data.model))
    return NextResponse.json({ error: `Unknown model: ${parsed.data.model}` }, { status: 400 });

  const conversation = await updateConversation(session.user.id, id, parsed.data);
  if (!conversation) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ conversation });
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!(await deleteConversation(session.user.id, id)))
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
