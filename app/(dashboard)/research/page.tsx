"use client";

import Link from "next/link";

export default function ResearchPage() {
  return (
    <section className="flex flex-col gap-section">
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg text-ink">Research</h1>
      </div>
      <p className="font-body text-body-lg text-muted">
        Deep research with cited sources. Research mode uses Research Teal accents.
      </p>
      <div className="flex flex-col gap-gutter-sm">
        <Link
          href="/dashboard/research/new"
          className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-md bg-primary text-on-primary font-label text-label-lg transition-colors hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          Start new research
        </Link>
      </div>
    </section>
  );
}