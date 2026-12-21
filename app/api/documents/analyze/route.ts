import { auth } from "@/lib/auth";
import { analyzeDocument } from "@/services/ai/document-qa";
import { MAX_DOCUMENT_CONTEXT_CHARS } from "@/lib/document-search";
import { NextResponse } from "next/server";
import { z } from "zod";

// The document itself never comes here: the browser reads it in memory and
// sends an excerpt (its start plus samples from throughout). So there is no
// upload size limit, and nothing is stored.
const bodySchema = z.object({
  fileName: z.string().trim().min(1).max(300),
  excerpt: z.string().min(1).max(MAX_DOCUMENT_CONTEXT_CHARS),
  wordCount: z.number().int().nonnegative().optional(),
});

export const maxDuration = 60;

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  try {
    return NextResponse.json({ overview: await analyzeDocument(parsed.data) });
  } catch {
    return NextResponse.json({
      overview: "The document was read, but the AI analysis failed. You can still ask questions about it below.",
    });
  }
}
