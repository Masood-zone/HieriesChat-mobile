"use client";

import Link from "next/link";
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
    <section className="flex flex-col gap-section pb-6">
      <section className="flex flex-col gap-gutter-lg">
        <h1 className="font-headline text-headline-lg text-ink text-balance">
          {session ? `${greeting}, ${session.user?.name ?? "there"}.` : "What are we working on?"}
        </h1>
        <div className="flex flex-wrap gap-gutter-sm">
          <Link href="/chat" className="inline-flex items-center min-h-[44px] px-4 rounded-full border border-border bg-surface text-ink font-label text-label-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
            <span className="font-label text-label-md">Explain a concept</span>
          </Link>
          <Link href="/research" className="inline-flex items-center min-h-[44px] px-4 rounded-full border border-border bg-surface text-ink font-label text-label-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
            <span className="font-label text-label-md">Research a topic</span>
          </Link>
          <Link href="/generate" className="inline-flex items-center min-h-[44px] px-4 rounded-full border border-border bg-surface text-ink font-label text-label-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
            <span className="font-label text-label-md">Draft something</span>
          </Link>
        </div>
      </section>

      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-label text-label-md text-muted uppercase tracking-wider">Recent</h2>
        </div>
        <div className="rounded-md border border-border bg-surface p-4 flex flex-col items-center text-center gap-gutter-sm">
          <span className="material-symbols-outlined text-[28px] text-faint" aria-hidden="true">
            history
          </span>
          <p className="font-body text-body-md text-muted text-pretty">
            Nothing here yet. Start a chat or a research topic and it will show up in this list.
          </p>
          <Link
            href="/chat"
            className="inline-flex items-center min-h-[44px] px-4 rounded-full border border-border bg-surface text-ink font-label text-label-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            Start a chat
          </Link>
        </div>
      </section>
    </section>
  );
}