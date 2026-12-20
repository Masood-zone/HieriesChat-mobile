import { auth } from "@/lib/auth";
import { parseDocument } from "@/services/ai/document-parse";
import { answerQuestionAboutDocument } from "@/services/ai/document-qa";
import { NextResponse } from "next/server";

const MAX_BYTES = 20 * 1024 * 1024; // 20 MB

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const question = (formData.get("question") as string) ?? "";

  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (file.size > MAX_BYTES)
    return NextResponse.json({ error: "File too large" }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const parsed = await parseDocument(buffer, file.type);

  let answer: string | null = null;
  if (question.trim()) {
    answer = await answerQuestionAboutDocument({
      documentText: parsed.text,
      question,
    });
  }

  return NextResponse.json({
    text: parsed.text,
    format: parsed.format,
    answer,
  });
}