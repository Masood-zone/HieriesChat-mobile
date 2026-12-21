import { auth } from "@/lib/auth";
import { getTopic } from "@/services/research/topics";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ topicId: string }> },
) {
  const { topicId } = await params;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const topic = await getTopic(session.user.id, topicId);
  if (!topic) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    topic: {
      id: topic.id,
      title: topic.title,
      summary: topic.summary,
      createdAt: topic.createdAt,
      updatedAt: topic.updatedAt,
      messages: topic.messages,
    },
  });
}