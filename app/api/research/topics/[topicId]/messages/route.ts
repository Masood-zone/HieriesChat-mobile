import { auth } from "@/lib/auth";
import { addMessage, getTopic } from "@/services/research/topics";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(10000),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ topicId: string }> },
) {
  const { topicId } = await params;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const topic = await getTopic(session.user.id, topicId);
  if (!topic) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ messages: topic.messages });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ topicId: string }> },
) {
  const { topicId } = await params;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const topic = await getTopic(session.user.id, topicId);
  if (!topic) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const message = await addMessage(topicId, parsed.data.role, parsed.data.content);
  return NextResponse.json({ message }, { status: 201 });
}