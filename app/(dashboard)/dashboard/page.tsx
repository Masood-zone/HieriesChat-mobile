"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { getSession, SessionData } from "@/lib/auth-client";
import { formatRelativeTime } from "@/lib/utils";
import type { ConversationSummaryDTO } from "@/types/chat";

type TopicRow = {
  id: string;
  title: string;
  summary: string | null;
  updatedAt: string;
  messages: { content: string }[];
};

type RecentItem = {
  id: string;
  kind: "chat" | "research";
  title: string;
  preview: string;
  updatedAt: string;
};

const RECENT_KEY = ["dashboard-recent"] as const;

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

  // Recent chats and research topics, merged newest-first.
  const recent = useQuery({
    queryKey: RECENT_KEY,
    queryFn: async (): Promise<RecentItem[]> => {
      const [chats, topics] = await Promise.all([
        api
          .get<{ conversations: ConversationSummaryDTO[] }>("/chat/conversations")
          .then((res) =>
            res.data.conversations.map((c) => ({
              id: c.id,
              kind: "chat" as const,
              title: c.title,
              preview: c.preview,
              updatedAt: c.updatedAt,
            })),
          ),
        api
          .get<{ topics: TopicRow[] }>("/research/topics")
          .then((res) =>
            res.data.topics.map((t) => ({
              id: t.id,
              kind: "research" as const,
              title: t.title,
              preview: t.messages[0]?.content ?? "",
              updatedAt: t.updatedAt,
            })),
          ),
      ]);
      return [...chats, ...topics]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 8);
    },
  });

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

        {recent.isPending && (
          <p className="font-body text-body-md text-muted" role="status">
            Loading…
          </p>
        )}

        {recent.isError && (
          <div className="rounded-md border border-danger bg-danger-tint p-3 text-danger text-body-md" role="alert">
            Could not load your recent activity.{" "}
            <button
              type="button"
              onClick={() => recent.refetch()}
              className="underline font-label text-label-md"
            >
              Retry
            </button>
          </div>
        )}

        {recent.data && recent.data.length === 0 && (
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
        )}

        {recent.data && recent.data.length > 0 && (
          <ul className="flex flex-col rounded-md border border-border bg-surface divide-y divide-border overflow-hidden">
            {recent.data.map((item) => (
              <li key={`${item.kind}-${item.id}`}>
                <Link
                  href={item.kind === "chat" ? `/chat/${item.id}` : `/research/${item.id}`}
                  className="w-full text-left px-4 py-3.5 min-h-[44px] hover:bg-sheet/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${item.kind === "chat" ? "bg-gold" : "bg-research-teal"}`}
                        title={item.kind === "chat" ? "Chat" : "Research topic"}
                      ></span>
                      <span className="font-label text-label-lg font-medium text-ink line-clamp-1">
                        {item.title}
                      </span>
                    </div>
                    <span className="font-label text-label-sm text-muted shrink-0 tabular-nums">
                      {formatRelativeTime(item.updatedAt)}
                    </span>
                  </div>
                  {item.preview && (
                    <p className="font-body text-label-md text-muted line-clamp-1 pl-4">
                      {item.preview}
                    </p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}