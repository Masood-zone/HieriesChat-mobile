"use client";

import { useState } from "react";

export default function GeneratePage() {
  const [topic, setTopic] = useState("");
  const [format, setFormat] = useState<"md" | "txt">("md");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<{ content?: string; error?: string }>({});

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!topic.trim()) return;
    setGenerating(true);
    setResult({});
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, format }),
      });
      if (!res.ok) throw new Error("Generation failed");
      const data = await res.json();
      setResult({ content: data.content });
    } catch (err) {
      setResult({ error: err instanceof Error ? err.message : "Failed to generate" });
    } finally {
      setGenerating(false);
    }
  }

  return (
    <section className="flex flex-col gap-section pb-6">
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg text-ink">Generate</h1>
      </div>
      <p className="font-body text-body-lg text-muted">
        Generate a document from a topic. Returns plain text or markdown.
      </p>

      <form onSubmit={handleGenerate} className="flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-sm">
          <label className="font-label text-label-md text-ink">Topic</label>
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. How SQLite WAL mode works"
            className="flex-1 min-w-0 border border-border rounded-md bg-surface p-3 text-ink placeholder:text-faint font-body text-body-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <label className="font-label text-label-md text-ink">Format</label>
          <div className="flex gap-gutter-sm">
            <button
              type="button"
              onClick={() => setFormat("md")}
              className={`inline-flex items-center justify-center min-h-[44px] px-4 rounded-md border border-border ${format === "md" ? "bg-gold-tint text-on-gold-tint" : "bg-surface text-ink"} font-label text-label-md hover:bg-gold-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold`}
            >
              Markdown
            </button>
            <button
              type="button"
              onClick={() => setFormat("txt")}
              className={`inline-flex items-center justify-center min-h-[44px] px-4 rounded-md border border-border ${format === "txt" ? "bg-gold-tint text-on-gold-tint" : "bg-surface text-ink"} font-label text-label-md hover:bg-gold-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold`}
            >
              Plain text
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={generating}
          className="w-full inline-flex items-center justify-center min-h-[48px] px-6 rounded-md bg-primary text-on-primary font-label text-label-lg transition-colors hover:opacity-95 disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          {generating ? "Generating…" : "Generate document"}
        </button>
      </form>

      {result.error && (
        <div className="rounded-md border border-danger bg-danger-tint p-3 text-danger text-body-md">
          {result.error}
        </div>
      )}

      {result.content && (
        <section className="flex flex-col gap-gutter-md">
          <h2 className="font-label text-label-md text-muted uppercase tracking-wider">Document</h2>
          <div className="rounded-md border border-border bg-surface p-4 font-body text-body-lg text-ink overflow-auto max-h-[400px] whitespace-pre-wrap">
            {result.content}
          </div>
          <button
            type="button"
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-md border border-border bg-surface text-ink font-label text-label-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            onClick={() => {
              navigator.clipboard.writeText(result.content ?? "");
            }}
          >
            Copy to clipboard
          </button>
        </section>
      )}
    </section>
  );
}