"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { dayGroup, formatRelativeTime } from "@/lib/utils";
import type { ConversationSummaryDTO } from "@/types/chat";

export const CONVERSATIONS_KEY = ["chat-conversations"] as const;

const GROUPS = ["Today", "Yesterday", "Earlier"] as const;

/**
 * Full-height sheet with the user's conversations, newest first, grouped by
 * day. Open one, start a new chat, rename or delete (with a confirm step).
 */
export function HistorySheet({
  open,
  onOpenChange,
  currentId,
  onOpenConversation,
  onNewChat,
  onDeleted,
  onRenamed,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  currentId: string | null;
  onOpenConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleted: (id: string) => void;
  onRenamed?: (id: string, title: string) => void;
}) {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: CONVERSATIONS_KEY,
    queryFn: async () => (await api.get<{ conversations: ConversationSummaryDTO[] }>("/chat/conversations")).data.conversations,
    enabled: open,
  });
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);

  const rename = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => api.patch(`/chat/conversations/${id}`, { title }),
    onSuccess: (_r, { id, title }) => { setEditing(null); onRenamed?.(id, title); queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY }); },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/chat/conversations/${id}`),
    onSuccess: (_r, id) => { setConfirming(null); queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY }); onDeleted(id); },
  });

  const rows = list.data ?? [];
  const grouped = GROUPS.map((g) => ({ g, items: rows.filter((c) => dayGroup(c.updatedAt) === g) })).filter((x) => x.items.length);
  const small = "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm text-muted hover:bg-sheet hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

  return (
    <Dialog.Root open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) { setEditing(null); setConfirming(null); } }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/30" />
        <Dialog.Content className="fixed inset-y-0 left-1/2 z-50 flex w-full max-w-[390px] -translate-x-1/2 flex-col bg-background focus:outline-none">
          <div className="flex items-center justify-between border-b border-border px-page-margin pt-3 pb-2">
            <Dialog.Title className="font-headline text-title-lg text-ink">Chats</Dialog.Title>
            <Dialog.Description className="sr-only">Your saved conversations, newest first.</Dialog.Description>
            <Dialog.Close className={small} aria-label="Close chats">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">close</span>
            </Dialog.Close>
          </div>

          <div className="px-page-margin py-3">
            <button
              type="button"
              onClick={() => { onNewChat(); onOpenChange(false); }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-4 font-label text-label-lg text-on-primary hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">edit_square</span>
              New chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-page-margin pb-6">
            {list.isPending && <p className="py-6 text-center font-body text-body-md text-muted" role="status">Loading chats…</p>}
            {list.isError && (
              <div role="alert" className="rounded-md border border-danger/30 bg-danger-tint p-3 font-body text-body-md text-on-danger-tint">
                Couldn&apos;t load your chats.{" "}
                <button type="button" onClick={() => list.refetch()} className="underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">Try again</button>
              </div>
            )}
            {list.isSuccess && !rows.length && (
              <p className="py-10 text-center font-body text-body-md text-muted">No chats yet. Your conversations will appear here.</p>
            )}
            {grouped.map(({ g, items }) => (
              <section key={g} className="mt-3 first:mt-0" aria-label={g}>
                <h3 className="mb-1 font-label text-label-sm uppercase tracking-wide text-muted">{g}</h3>
                <ul className="flex flex-col">
                  {items.map((c) => (
                    <li key={c.id} className={`rounded-md ${c.id === currentId ? "bg-sheet" : ""}`}>
                      {editing === c.id ? (
                        <form
                          className="flex items-center gap-1 py-1"
                          onSubmit={(e) => { e.preventDefault(); if (draft.trim()) rename.mutate({ id: c.id, title: draft.trim() }); }}
                        >
                          <label htmlFor={`rename-${c.id}`} className="sr-only">Chat title</label>
                          <input
                            id={`rename-${c.id}`}
                            autoFocus
                            value={draft}
                            maxLength={200}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setEditing(null); } }}
                            className="min-h-[44px] min-w-0 flex-1 rounded-sm border border-border bg-surface px-2 font-body text-body-md text-ink focus:border-gold focus:outline-none"
                          />
                          <button type="submit" className={small} aria-label="Save title" disabled={rename.isPending}>
                            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">check</span>
                          </button>
                          <button type="button" className={small} aria-label="Cancel rename" onClick={() => setEditing(null)}>
                            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
                          </button>
                        </form>
                      ) : confirming === c.id ? (
                        <div className="flex items-center gap-2 py-2 pl-2" role="group" aria-label={`Delete ${c.title}?`}>
                          <span className="min-w-0 flex-1 font-body text-body-md text-ink">Delete this chat?</span>
                          <button type="button" onClick={() => remove.mutate(c.id)} disabled={remove.isPending} className="min-h-[44px] rounded-sm bg-danger px-3 font-label text-label-md text-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">Delete</button>
                          <button type="button" onClick={() => setConfirming(null)} className="min-h-[44px] rounded-sm px-3 font-label text-label-md text-muted hover:bg-sheet focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">Cancel</button>
                        </div>
                      ) : (
                        <div className="flex items-center">
                          <button
                            type="button"
                            onClick={() => { onOpenConversation(c.id); onOpenChange(false); }}
                            aria-current={c.id === currentId ? "page" : undefined}
                            className="flex min-h-[56px] min-w-0 flex-1 flex-col justify-center rounded-md px-2 py-2 text-left hover:bg-sheet focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                          >
                            <span className="flex items-baseline gap-2">
                              <span className="min-w-0 flex-1 truncate font-label text-label-lg text-ink">{c.title}</span>
                              <span className="shrink-0 font-label text-label-sm text-muted">{formatRelativeTime(c.updatedAt)}</span>
                            </span>
                            {c.preview && <span className="truncate font-body text-body-md text-muted">{c.preview}</span>}
                          </button>
                          <button type="button" className={small} aria-label={`Rename ${c.title}`} onClick={() => { setEditing(c.id); setDraft(c.title); setConfirming(null); }}>
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
                          </button>
                          <button type="button" className={small} aria-label={`Delete ${c.title}`} onClick={() => { setConfirming(c.id); setEditing(null); }}>
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
