"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

type TopicRow = {
  id: string;
  title: string;
  summary: string | null;
  updatedAt: string;
  messages: { content: string }[];
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

export default function ResearchPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [title, setTitle] = useState("");

  const topics = useQuery({
    queryKey: ["research-topics"],
    queryFn: async () => {
      const res = await api.get<{ topics: TopicRow[] }>("/research/topics");
      return res.data.topics;
    },
  });

  const create = useMutation({
    mutationFn: async (topicTitle: string) => {
      const res = await api.post<{ topic: { id: string } }>("/research/topics", {
        title: topicTitle,
      });
      return res.data.topic;
    },
    onSuccess: (topic) => {
      setTitle("");
      queryClient.invalidateQueries({ queryKey: ["research-topics"] });
      router.push(`/research/${topic.id}`);
    },
  });

  return (
    <section className="flex flex-col gap-section pb-6">
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg text-ink">Research</h1>
      </div>
      <p className="font-body text-body-lg text-muted">
        Deep research topics with a saved message history.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) create.mutate(title.trim());
        }}
        className="flex flex-col gap-gutter-sm"
      >
        <label htmlFor="topic-title" className="font-label text-label-md text-ink">
          New topic
        </label>
        <div className="flex items-center gap-gutter-sm">
          <input
            id="topic-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. EU AI Act compliance for SaaS"
            className="flex-1 min-w-0 border border-border rounded-md bg-surface p-3 text-ink placeholder:text-faint font-body text-body-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          <button
            type="submit"
            disabled={create.isPending || !title.trim()}
            aria-label="Create research topic"
            className="inline-flex items-center justify-center w-[48px] h-[48px] rounded-md bg-primary text-on-primary hover:opacity-95 transition-opacity disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold shrink-0"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              add
            </span>
          </button>
        </div>
        {create.error && (
          <p className="font-label text-label-sm text-danger" role="alert">
            Could not create the topic. Try again.
          </p>
        )}
      </form>

      <div className="flex flex-col gap-gutter-md">
        <h2 className="font-label text-label-md text-muted uppercase tracking-wider">
          Your topics
        </h2>

        {topics.isPending && (
          <p className="font-body text-body-md text-muted" role="status">
            Loading topics…
          </p>
        )}

        {topics.isError && (
          <div className="rounded-md border border-danger bg-danger-tint p-3 text-danger text-body-md" role="alert">
            Could not load your topics.{" "}
            <button
              type="button"
              onClick={() => topics.refetch()}
              className="underline font-label text-label-md"
            >
              Retry
            </button>
          </div>
        )}

        {topics.data && topics.data.length === 0 && (
          <div className="rounded-md border border-border bg-surface p-4 flex flex-col items-center text-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[28px] text-faint" aria-hidden="true">
              auto_stories
            </span>
            <p className="font-body text-body-md text-muted text-pretty">
              No research topics yet. Create one above to start a deep-dive with saved history.
            </p>
          </div>
        )}

        {topics.data && topics.data.length > 0 && (
          <ul className="flex flex-col rounded-md border border-border bg-surface divide-y divide-border overflow-hidden">
            {topics.data.map((topic) => (
              <li key={topic.id}>
                <Link
                  href={`/research/${topic.id}`}
                  className="w-full text-left px-4 py-3.5 min-h-[44px] hover:bg-sheet/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span
                        className="w-2 h-2 rounded-full bg-research-teal shrink-0"
                        title="Research topic"
                      ></span>
                      <span className="font-label text-label-lg font-medium text-ink line-clamp-1">
                        {topic.title}
                      </span>
                    </div>
                    <span className="font-label text-label-sm text-muted shrink-0 tabular-nums">
                      {timeAgo(topic.updatedAt)}
                    </span>
                  </div>
                  {topic.messages[0]?.content && (
                    <p className="font-body text-label-md text-muted line-clamp-1 pl-4">
                      {topic.messages[0].content}
                    </p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}