import { auth } from "@/lib/auth";
import { CHAT_MODELS, DEFAULT_CHAT_MODEL } from "@/lib/models";
import { NextResponse } from "next/server";

// The catalog the model picker shows. A single endpoint so it can later be
// filtered to what the NVIDIA key can access.
export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const models = CHAT_MODELS.map((m) => ({ id: m.id, label: m.label, blurb: m.blurb, vision: m.vision, context: m.context }));
  return NextResponse.json({ models, defaultModel: DEFAULT_CHAT_MODEL });
}
