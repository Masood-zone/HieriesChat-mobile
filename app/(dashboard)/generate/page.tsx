"use client";

import { useState } from "react";
import { copyText } from "@/lib/utils";

type Format = "docx" | "pdf" | "md" | "txt";

type GeneratedFile = {
  format: Format;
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

const FORMAT_LABELS: Record<Format, string> = {
  docx: "Word",
  pdf: "PDF",
  md: "Markdown",
  txt: "Plain text",
};

function downloadFile(file: GeneratedFile) {
  const bytes = Uint8Array.from(atob(file.dataBase64), (c) => c.charCodeAt(0));
  const blob = new Blob([bytes], { type: file.mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function GeneratePage() {
  const [topicsText, setTopicsText] = useState("");
  const [formats, setFormats] = useState<Set<Format>>(new Set(["docx", "pdf"]));
  const [generating, setGenerating] = useState(false);
  const [documents, setDocuments] = useState<GeneratedDocument[] | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const topics = topicsText
    .split("\n")
    .map((t) => t.trim())
    .filter(Boolean);

  const wordPdfActive = formats.has("docx") && formats.has("pdf");

  function toggleFormat(format: Format) {
    setFormats((prev) => {
      const next = new Set(prev);
      if (next.has(format)) {
        next.delete(format);
      } else {
        next.add(format);
      }
      // Never allow an empty selection.
      return next.size === 0 ? prev : next;
    });
  }

  function toggleWordPdf() {
    setFormats((prev) => {
      if (prev.has("docx") && prev.has("pdf")) {
        const next = new Set(prev);
        next.delete("docx");
        next.delete("pdf");
        return next.size === 0 ? prev : next;
      }
      return new Set([...prev, "docx", "pdf"]);
    });
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (topics.length === 0 || generating) return;
    setGenerating(true);
    setDocuments(null);
    setErrors([]);
    setError(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topics, formats: [...formats] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Generation failed");
      setDocuments(data.documents);
      setErrors(data.errors ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate");
    } finally {
      setGenerating(false);
    }
  }

  const chipClass = (active: boolean) =>
    `inline-flex items-center justify-center min-h-[44px] px-4 rounded-md border border-border ${
      active ? "bg-gold-tint text-on-gold-tint" : "bg-surface text-ink"
    } font-label text-label-md hover:bg-gold-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold`;

  return (
    <section className="flex flex-col gap-section pb-6">
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg text-ink">Generate</h1>
      </div>
      <p className="font-body text-body-lg text-muted">
        One topic per line — each line becomes its own document. Default output
        is a professional Word + PDF pair; pick other formats if you prefer.
      </p>

      <form onSubmit={handleGenerate} className="flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-sm">
          <label
            htmlFor="topics"
            className="font-label text-label-md text-ink"
          >
            Topics ({topics.length}/5)
          </label>
          <textarea
            id="topics"
            value={topicsText}
            onChange={(e) => setTopicsText(e.target.value)}
            placeholder={"One topic per line, e.g.:\nHow SQLite WAL mode works\nA project proposal for a school festival"}
            rows={5}
            disabled={generating}
            className="w-full border border-border rounded-md bg-surface p-3 text-ink placeholder:text-faint font-body text-body-lg resize-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <span className="font-label text-label-md text-ink">Format</span>
          <div className="flex flex-wrap gap-gutter-sm">
            <button
              type="button"
              onClick={toggleWordPdf}
              aria-pressed={wordPdfActive}
              className={chipClass(wordPdfActive)}
            >
              Word + PDF
            </button>
            {(Object.keys(FORMAT_LABELS) as Format[]).map((format) => (
              <button
                key={format}
                type="button"
                onClick={() => toggleFormat(format)}
                aria-pressed={formats.has(format)}
                className={chipClass(formats.has(format))}
              >
                {FORMAT_LABELS[format]}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={generating || topics.length === 0}
          className="w-full inline-flex items-center justify-center min-h-[48px] px-6 rounded-md bg-primary text-on-primary font-label text-label-lg transition-colors hover:opacity-95 disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          {generating
            ? "Generating…"
            : topics.length > 1
              ? `Generate ${topics.length} documents`
              : "Generate document"}
        </button>
      </form>

      {error && (
        <div
          className="rounded-md border border-danger bg-danger-tint p-3 text-danger text-body-md"
          role="alert"
        >
          {error}
        </div>
      )}

      {errors.length > 0 && (
        <div
          className="rounded-md border border-danger bg-danger-tint p-3 text-danger text-body-md"
          role="alert"
        >
          <p className="font-label text-label-md mb-1">Some documents failed:</p>
          <ul className="list-disc pl-5 space-y-1">
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {documents?.map((doc, i) => (
        <section
          key={i}
          className="flex flex-col gap-gutter-md rounded-md border border-border bg-surface p-4"
        >
          <h2 className="font-headline text-title-md text-ink">{doc.title}</h2>

          {doc.error ? (
            <p className="font-body text-body-md text-danger">{doc.error}</p>
          ) : (
            <>
              <div className="rounded-md border border-border bg-background p-3 font-body text-body-md text-ink overflow-auto max-h-[300px] whitespace-pre-wrap">
                {doc.markdown}
              </div>
              <div className="flex flex-wrap gap-gutter-sm">
                {doc.files.map((file) => (
                  <button
                    key={file.format}
                    type="button"
                    onClick={() => downloadFile(file)}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-md bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      download
                    </span>
                    {file.format === "docx"
                      ? "Download .docx"
                      : file.format === "pdf"
                        ? "Download .pdf"
                        : file.format === "md"
                          ? "Download .md"
                          : "Download .txt"}
                  </button>
                ))}
                <button
                  type="button"
                  className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-md border border-border bg-surface text-ink font-label text-label-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                  onClick={async () => {
                    if (await copyText(doc.markdown)) {
                      setCopiedIndex(i);
                      setTimeout(() => setCopiedIndex(null), 1500);
                    }
                  }}
                >
                  {copiedIndex === i ? "Copied" : "Copy markdown"}
                </button>
              </div>
            </>
          )}
        </section>
      ))}
    </section>
  );
}