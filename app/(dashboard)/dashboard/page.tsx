"use client";

import { useEffect, useState } from "react";
import { getSession, SessionData } from "@/lib/auth-client";

export default function DashboardPage() {
  const [session, setSession] = useState<SessionData | null>(null);
  const greeting = (() => {
    const hour = new Date().getHours();
    return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  })();

  useEffect(() => {
    let mounted = true;
    getSession().then(({ data }) => {
      if (mounted) setSession(data);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <section className="flex flex-col gap-section">
      <section className="flex flex-col gap-gutter-lg">
        <h1 className="font-headline text-headline-lg text-ink text-balance">
          {session ? `${greeting}, ${session.user?.name ?? "there"}.` : "What are we working on?"}
        </h1>
        <div className="flex flex-wrap gap-gutter-sm">
          <button className="inline-flex items-center min-h-[44px] px-4 rounded-full border border-border bg-surface text-ink font-label text-label-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
            <span className="font-label text-label-md">Explain a concept</span>
          </button>
          <button className="inline-flex items-center min-h-[44px] px-4 rounded-full border border-border bg-surface text-ink font-label text-label-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
            <span className="font-label text-label-md">Research a topic</span>
          </button>
          <button className="inline-flex items-center min-h-[44px] px-4 rounded-full border border-border bg-surface text-ink font-label text-label-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
            <span className="font-label text-label-md">Draft something</span>
          </button>
        </div>
      </section>

      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-label text-label-md text-muted uppercase tracking-wider">Recent</h2>
        </div>
        <div className="flex flex-col rounded-md border border-border bg-surface divide-y divide-border overflow-hidden">
          <button className="w-full text-left px-4 py-3.5 min-h-[44px] hover:bg-sheet/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold flex flex-col gap-1">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <span className="w-2 h-2 rounded-full bg-gold shrink-0" title="Used web search"></span>
                <span className="font-label text-label-lg font-medium text-ink line-clamp-1">React Native streaming fetch</span>
              </div>
              <span className="font-label text-label-sm text-muted shrink-0 tabular-nums">12m</span>
            </div>
            <p className="font-body text-label-md text-muted line-clamp-1 pl-4">
              ReadableStream support on Hermes requires polyfill or SSE...
            </p>
          </button>
          <button className="w-full text-left px-4 py-3.5 min-h-[44px] hover:bg-sheet/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold flex flex-col gap-1">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <span className="w-2 h-2 rounded-full bg-research-teal shrink-0" title="Deep research"></span>
                <span className="font-label text-label-lg font-medium text-ink line-clamp-1">EU AI Act compliance for SaaS</span>
              </div>
              <span className="font-label text-label-sm text-muted shrink-0 tabular-nums">2h</span>
            </div>
            <p className="font-body text-label-md text-muted line-clamp-1 pl-4">
              Key obligations for GPAI deployers begin August 2026...
            </p>
          </button>
        </div>
      </section>
    </section>
  );
}