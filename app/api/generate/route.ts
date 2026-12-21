import { auth } from "@/lib/auth";
import { generateDocumentContent } from "@/services/ai/document-generation";
import { markdownToDocx } from "@/services/export/markdown-to-docx";
import { markdownToPdf } from "@/services/export/markdown-to-pdf";
import { NextResponse } from "next/server";
import { z } from "zod";

export const maxDuration = 60;

const bodySchema = z.object({
  topics: z.array(z.string().min(1).max(500)).min(1).max(5),
  formats: z
    .array(z.enum(["docx", "pdf", "md", "txt"]))
    .min(1)
    .max(4)
    .optional(),
});

const MIME: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
  md: "text/markdown",
  txt: "text/plain",
};

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "document"
  );
}

function extractTitle(markdown: string, fallback: string): string {
  const match = markdown.match(/^#\s+(.+)$/m);
  return (match?.[1] ?? fallback).trim().slice(0, 200);
}

function markdownToPlain(markdown: string): string {
  return markdown
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
}

type GeneratedFile = {
  format: "docx" | "pdf" | "md" | "txt";
  filename: string;
  mime: string;
  dataBase64: string;
};

type GeneratedDocument = {
  title: string;
  markdown: string;
  error?: string;
  files: GeneratedFile[];
};

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const { topics } = parsed.data;
  const formats = parsed.data.formats ?? ["docx", "pdf"];

  const documents: GeneratedDocument[] = [];
  const errors: string[] = [];

  // Sequential to be gentle on the AI API; one failure doesn't sink the rest.
  for (const topic of topics) {
    const trimmed = topic.trim();
    try {
      const markdown = await generateDocumentContent({ topic: trimmed });
      if (!markdown.trim()) throw new Error("Empty generation result");

      const title = extractTitle(markdown, trimmed);
      const slug = slugify(title);
      const files: GeneratedFile[] = [];

      for (const format of formats) {
        let buffer: Buffer;
        if (format === "docx") {
          buffer = await markdownToDocx(title, markdown);
        } else if (format === "pdf") {
          buffer = await markdownToPdf(title, markdown);
        } else if (format === "md") {
          buffer = Buffer.from(markdown, "utf-8");
        } else {
          buffer = Buffer.from(markdownToPlain(markdown), "utf-8");
        }
        files.push({
          format,
          filename: `${slug}.${format}`,
          mime: MIME[format],
          dataBase64: buffer.toString("base64"),
        });
      }

      documents.push({ title, markdown, files });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Generation failed";
      errors.push(`"${trimmed.slice(0, 60)}": ${message}`);
      documents.push({
        title: trimmed.slice(0, 200),
        markdown: "",
        error: message,
        files: [],
      });
    }
  }

  return NextResponse.json({ documents, errors });
}