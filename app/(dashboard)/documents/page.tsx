"use client";

import React, { useState, useRef } from "react";

export default function DocumentsPage() {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<{ text?: string; answer?: string; error?: string }>({});
  const [question, setQuestion] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setResult({});
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (question.trim()) formData.append("question", question);
      const res = await fetch("/api/documents/analyze", { method: "POST", body: formData });
      if (!res.ok) throw new Error("Upload failed");
      setResult(await res.json());
    } catch (err) {
      setResult({ error: err instanceof Error ? err.message : "Failed to analyze" });
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="flex flex-col gap-section pb-6">
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg text-ink">Documents</h1>
      </div>
      <p className="font-body text-body-lg text-muted">
        Upload a PDF or DOCX and ask questions about it. Files are parsed in memory only — nothing is stored.
      </p>

      <form onSubmit={handleUpload} className="flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-sm">
          <label className="font-label text-label-md text-ink">Upload document (PDF, DOCX or TXT)</label>
          <button
            type="button"
            className="flex items-center justify-center min-h-[52px] rounded-md border border-border bg-surface text-ink font-label text-label-lg hover:bg-gold-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            onClick={() => inputRef.current?.click()}
          >
            Choose file
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
              }}
            />
            {file && (
              <span className="ml-3 font-mono text-mono-sm text-gold-text">{file.name}</span>
            )}
          </button>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <label className="font-label text-label-md text-ink">Question (optional)</label>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="What is this document about?"
            rows={3}
            className="flex-1 min-w-0 border border-border rounded-md bg-surface p-3 text-ink placeholder:text-faint font-body text-body-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
        </div>

        <button
          type="submit"
          disabled={uploading || !file}
          className="w-full inline-flex items-center justify-center min-h-[48px] px-6 rounded-md bg-primary text-on-primary font-label text-label-lg transition-colors hover:opacity-95 disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          {uploading ? "Analyzing…" : "Analyze document"}
        </button>
      </form>

      {result.error && (
        <div className="rounded-md border border-danger bg-danger-tint p-3 text-danger text-body-md">
          {result.error}
        </div>
      )}

      {result.text && (
        <section className="flex flex-col gap-gutter-md">
          <h2 className="font-label text-label-md text-muted uppercase tracking-wider">Extracted text</h2>
          <div className="rounded-md border border-border bg-surface-code p-4 font-mono text-mono-sm text-on-surface-code overflow-auto max-h-[300px]">
            {result.text}
          </div>
        </section>
      )}

      {result.answer && (
        <section className="flex flex-col gap-gutter-md">
          <h2 className="font-label text-label-md text-muted uppercase tracking-wider">Answer</h2>
          <div className="rounded-md border border-border bg-surface p-4 text-body-lg text-ink">
            {result.answer}
          </div>
        </section>
      )}
    </section>
  );
}