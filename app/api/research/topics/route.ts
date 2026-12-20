import { auth } from "@/lib/auth";
import { listTopics, createTopic } from "@/services/research/topics";
import { NextResponse } from "next/server";
import { z } from "zod";

const createSchema = z.object({ title: z.string().min(1).max(200) });

export async function GET(req: Request) {
  const session = await auth.api.getSession({
    headers: req.headers,
  });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const topics = await listTopics(session.user.id);
  return NextResponse.json({ topics });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const topic = await createTopic(session.user.id, parsed.data.title);
  return NextResponse.json({ topic }, { status: 201 });
}