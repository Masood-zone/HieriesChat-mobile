import { auth } from "@/lib/auth";
import { generateDocument } from "@/services/ai/document-generation";
import { NextResponse } from "next/server";
import { z } from "zod";

const bodySchema = z.object({
  topic: z.string().min(1).max(500),
  format: z.enum(["md", "txt"]),
});

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const content = await generateDocument({
    topic: parsed.data.topic,
    format: parsed.data.format,
  });

  return NextResponse.json({ content });
}