"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useState, useEffect } from "react";
import { getSession, type SessionData } from "@/lib/auth-client";
import { BottomNav } from "@/components/dashboard/bottom-nav";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, setSession] = useState<SessionData | null>(null);
  const [checked, setChecked] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let mounted = true;
    getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data);
      setChecked(true);
      if (!data) {
        // Send the user back to the page they asked for after signing in.
        // window.location.pathname avoids usePathname() here, which would
        // block prerendering of dynamic routes (e.g. /research/[topicId]).
        router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      }
    });
    return () => {
      mounted = false;
    };
  }, [router]);

  if (!checked || !session) {
    return (
      <main
        className="min-h-dvh w-full max-w-[390px] mx-auto flex items-center justify-center bg-background"
        role="status"
        aria-label="Loading"
      >
        <span
          className="material-symbols-outlined text-[32px] text-gold animate-spin"
          aria-hidden="true"
        >
          progress_activity
        </span>
      </main>
    );
  }

  return (
    <main className="h-dvh w-full max-w-[390px] mx-auto flex flex-col bg-background">
      {/* Top bar */}
      <header className="shrink-0 z-20 bg-background/95 border-b border-border px-page-margin pt-3 pb-2 flex items-center justify-between">
        <Link
          href="/dashboard"
          aria-label="HieriesChat home"
          className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -ml-2 rounded-md hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M13 2C13.35 4.2 14.3 5.15 16.5 5.5C14.3 5.85 13.35 6.8 13 9C12.65 6.8 11.7 5.85 9.5 5.5C11.7 5.15 12.65 4.2 13 2Z" fill="#B8963E"></path>
            <rect x="6" y="10.5" width="4" height="13" rx="1.5" fill="#14213D"></rect>
            <rect x="16" y="10.5" width="4" height="13" rx="1.5" fill="#14213D"></rect>
            <rect x="8.5" y="15.5" width="9" height="3" rx="1" fill="#14213D"></rect>
          </svg>
        </Link>
        <Link
          href="/dashboard"
          className="font-headline text-title-lg font-bold text-ink tracking-tight"
        >
          Heireis<span className="text-gold-text">Chat</span>
        </Link>
        <Link
          href="/settings"
          aria-label="Settings"
          className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-2 rounded-md text-ink hover:bg-sheet transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">settings</span>
        </Link>
      </header>

      {/* Scrollable page content. No bottom padding here: pages with a sticky
          composer (chat, research detail) must sit flush against the bottom
          nav — they add their own bottom padding instead. */}
      <div className="flex-1 min-h-0 overflow-y-auto px-page-margin pt-7 flex flex-col">
        {children}
      </div>

      {/* Bottom tab bar — usePathname streams in after prerender */}
      <Suspense
        fallback={
          <div className="shrink-0 border-t border-border bg-background/95 min-h-[52px]" aria-hidden="true" />
        }
      >
        <BottomNav />
      </Suspense>
    </main>
  );
}