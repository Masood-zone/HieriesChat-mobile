import { auth } from "@/lib/auth";
import { parseDocument } from "@/services/ai/document-parse";
import { analyzeDocument } from "@/services/ai/document-qa";
import { storeDocument } from "@/services/ai/document-store";
import { NextResponse } from "next/server";

const MAX_BYTES = 20 * 1024 * 1024; // 20 MB

export const maxDuration = 60;

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (file.size > MAX_BYTES)
    return NextResponse.json({ error: "File too large" }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());

  let parsed;
  try {
    parsed = await parseDocument(buffer, file.type);
  } catch {
    return NextResponse.json(
      { error: "Could not read this file. Supported: PDF, DOCX, TXT." },
      { status: 400 },
    );
  }

  if (!parsed.text.trim())
    return NextResponse.json(
      { error: "No readable text found in this file." },
      { status: 400 },
    );

  const documentId = storeDocument({
    text: parsed.text,
    format: parsed.format,
    fileName: file.name,
    userId: session.user.id,
  });

  let overview: string;
  try {
    overview = await analyzeDocument({
      documentText: parsed.text,
      fileName: file.name,
    });
  } catch {
    overview = "The document was uploaded, but the AI analysis failed. You can still ask questions about it below.";
  }

  return NextResponse.json({
    documentId,
    format: parsed.format,
    fileName: file.name,
    wordCount: parsed.text.split(/\s+/).filter(Boolean).length,
    overview,
  });
}