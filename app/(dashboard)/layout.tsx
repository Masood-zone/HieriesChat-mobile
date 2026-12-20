"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { getSession, type SessionData } from "@/lib/auth-client";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, setSession] = useState<SessionData | null>(null);

  useEffect(() => {
    getSession().then(({ data }) => setSession(data));
  }, []);

  if (!session) return null;

  return (
    <main className="min-h-[884px] w-full max-w-[390px] mx-auto flex flex-col bg-background">
      {/* Top bar */}
      <header className="sticky top-0 z-20 bg-background/95 border-b border-border px-page-margin pt-3 pb-2 flex items-center justify-between">
        <Link href="/dashboard">
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M13 2C13.35 4.2 14.3 5.15 16.5 5.5C14.3 5.85 13.35 6.8 13 9C12.65 6.8 11.7 5.85 9.5 5.5C11.7 5.15 12.65 4.2 13 2Z" fill="#B8963E"></path>
            <rect x="6" y="10.5" width="4" height="13" rx="1.5" fill="#14213D"></rect>
            <rect x="16" y="10.5" width="4" height="13" rx="1.5" fill="#14213D"></rect>
            <rect x="8.5" y="15.5" width="9" height="3" rx="1" fill="#14213D"></rect>
          </svg>
        </Link>
        <span className="font-headline text-title-lg font-bold text-ink tracking-tight">
          Heireis<span className="text-gold-text">Chat</span>
        </span>
        <button
          type="button"
          aria-label="Settings"
          className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-2 rounded-md text-ink hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">settings</span>
        </button>
      </header>

      <div className="flex-1 px-page-margin pt-7 pb-6 flex flex-col">{children}</div>
    </main>
  );
}