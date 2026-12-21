"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { getSession } from "@/lib/auth-client";
import { DEFAULT_CHAT_MODEL, findChatModel, modelLabel } from "@/lib/models";
import { useChatStream } from "@/hooks/useChatStream";
import { AssistantMessage, UserMessage, type UiMessage } from "@/components/chat/message-bubble";
import { stripImageNotes } from "@/lib/image-notes";
import { Composer, type ComposerHandle } from "@/components/chat/composer";
import { EmptyState } from "@/components/chat/empty-state";
import { CONVERSATIONS_KEY, HistorySheet } from "@/components/chat/history-sheet";
import { isImageFile, prepareImage, type PreparedImage } from "@/lib/image-compress";
import { readImageText, within } from "@/lib/image-ocr";
import { readDocument, type ReadDocument } from "@/lib/document-reader";
import { passageBudget, selectPassages } from "@/lib/document-search";
import { MAX_IMAGES } from "@/lib/models";
import type { ConversationDTO } from "@/types/chat";

export const LAST_CONVERSATION_KEY = "hieries.lastConversation";
const MODEL_KEY = "hieries.chatModel";

/** An attached image, with the text being read from it on the device (the fallback if NVIDIA can't read it). */
type AttachedImage = PreparedImage & { ocr: Promise<string> };

const localId = () => `local-${Math.random().toString(36).slice(2)}`;
/** Fired when the last-opened conversation changes (the Chat tab follows it). */
export const LAST_CONVERSATION_EVENT = "hieries:last-conversation";
const remember = (key: string, value: string | null) => {
  try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch { /* private mode */ }
  if (key === LAST_CONVERSATION_KEY) window.dispatchEvent(new Event(LAST_CONVERSATION_EVENT));
};
const recall = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };

/**
 * One chat, Claude-style: the thread, the composer, the model chip and the
 * history sheet. With no conversationId it is a new chat; the first message
 * creates the conversation on the server and the URL becomes /chat/<id>, so a
 * reload or the back button keeps it.
 */
export function ChatView({ conversationId: initialId }: { conversationId?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { streaming, send, stop } = useChatStream();

  const [conversationId, setConversationId] = useState<string | null>(initialId ?? null);
  const [title, setTitle] = useState<string>("New chat");
  const [messages, setMessages] = useState<UiMessage[]>([]);
  // A new chat starts on the model used last. (The dashboard layout renders
  // pages only in the browser, after the session check, so localStorage is there.)
  const [model, setModel] = useState<string>(() => {
    const saved = initialId || typeof window === "undefined" ? null : recall(MODEL_KEY);
    return findChatModel(saved) ? saved! : DEFAULT_CHAT_MODEL;
  });
  const [loading, setLoading] = useState<boolean>(!!initialId);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [userName, setUserName] = useState<string | undefined>();

  const [searchMode, setSearchMode] = useState(false);
  const [researchMode, setResearchMode] = useState(false);
  // Documents stay on this device, in memory; each message sends only the passages it needs.
  const [docs, setDocs] = useState<ReadDocument[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [images, setImages] = useState<AttachedImage[]>([]);

  const composer = useRef<ComposerHandle>(null);
  const thread = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const [showJump, setShowJump] = useState(false);

  useEffect(() => { getSession().then(({ data }) => setUserName(data?.user?.name ?? undefined)); }, []);

  // Load the conversation.
  useEffect(() => {
    if (!initialId) return;
    let live = true;
    api.get<{ conversation: ConversationDTO }>(`/chat/conversations/${initialId}`)
      .then(({ data }) => {
        if (!live) return;
        const c = data.conversation;
        setTitle(c.title);
        setModel(findChatModel(c.model) ? c.model : DEFAULT_CHAT_MODEL);
        setMessages(c.messages.map((m) => ({ id: m.id, role: m.role === "assistant" ? "assistant" : "user", content: m.content, model: m.model, images: m.attachments?.filter((a) => a.kind === "image").map((a) => ({ thumbUrl: a.thumbUrl, name: a.name })) })));
        remember(LAST_CONVERSATION_KEY, c.id);
      })
      .catch((e) => {
        if (!live) return;
        const status = e?.response?.status;
        if (status === 404) remember(LAST_CONVERSATION_KEY, null);
        setLoadError(status === 404 ? "This chat no longer exists." : "Couldn't load this chat.");
      })
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [initialId]);

  // ── Scrolling: follow the reply while the reader is at the bottom ──────────
  const scrollToBottom = useCallback((smooth = false) => {
    const el = thread.current;
    if (!el) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && !reduce ? "smooth" : "auto" });
  }, []);

  useLayoutEffect(() => {
    if (atBottom.current) scrollToBottom();
    else setShowJump(true);
  }, [messages, scrollToBottom]);

  const onScroll = () => {
    const el = thread.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    atBottom.current = near;
    if (near) setShowJump(false);
  };

  // ── Sending ────────────────────────────────────────────────────────────────
  const patchLast = (fn: (m: UiMessage) => UiMessage) =>
    setMessages((prev) => {
      const i = prev.length - 1;
      if (i < 0 || prev[i].role !== "assistant") return prev;
      const next = prev.slice();
      next[i] = fn(prev[i]);
      return next;
    });

  async function saveToResearch(question: string, reply: string) {
    try {
      const { data } = await api.post<{ topic: { id: string } }>("/research/topics", { title: question.slice(0, 80) });
      await api.post(`/research/topics/${data.topic.id}/messages`, { role: "user", content: question.slice(0, 10000) });
      await api.post(`/research/topics/${data.topic.id}/messages`, { role: "assistant", content: reply.slice(0, 10000) });
      patchLast((m) => ({ ...m, researchTopicId: data.topic.id }));
      queryClient.invalidateQueries({ queryKey: ["research-topics"] });
    } catch (err) {
      console.error("Failed to save to research:", err);
    }
  }

  const run = useCallback(async (opts: { text?: string; regenerate?: boolean; images?: AttachedImage[] }) => {
    const sentImages = opts.images ?? [];
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    const question = opts.text || stripImageNotes(lastUser?.content ?? "") || (sentImages.length || lastUser?.images?.length ? "Question about an image" : "");
    atBottom.current = true;
    setShowJump(false);
    setMessages((prev) => {
      let base = prev;
      // Retry/regenerate: replace the last reply instead of adding one.
      if (opts.regenerate && base.at(-1)?.role === "assistant") base = base.slice(0, -1);
      const add: UiMessage[] = opts.text || sentImages.length
        ? [{ id: localId(), role: "user", content: opts.text ?? "", images: sentImages.map((i) => ({ thumbUrl: i.thumbUrl, name: i.name })) }]
        : [];
      return [...base, ...add, { id: localId(), role: "assistant", content: "", model, status: "streaming" }];
    });

    // Without a saved conversation yet (the first send failed before the
    // server answered), a retry sends the question again as a new message.
    const body: Record<string, unknown> = conversationId && opts.regenerate
      ? { conversationId, regenerate: true, model }
      : { ...(conversationId ? { conversationId } : {}), message: opts.text ?? (sentImages.length ? "" : question), model };
    if (sentImages.length && !opts.regenerate) {
      // The on-device text usually finished while the question was typed; wait a little if not.
      patchLast((m) => ({ ...m, statusText: "Reading the text in your image…" }));
      const ocr = await Promise.all(sentImages.map((i) => within(i.ocr, 8_000, "")));
      patchLast((m) => ({ ...m, statusText: undefined }));
      body.images = sentImages.map(({ dataUrl, thumbUrl, name, width, height }, i) => ({
        dataUrl, thumbUrl, name, width, height, ...(ocr[i] ? { ocrText: ocr[i] } : {}),
      }));
    }
    if (searchMode) body.mode = "search";
    if (docs.length) {
      // The question picks the passages; a regenerate or image-only message falls back to the last question.
      const query = [opts.text, stripImageNotes(lastUser?.content ?? "")].filter(Boolean).join(" ");
      body.documents = selectPassages(docs, query, passageBudget(findChatModel(model)?.context));
    }

    // Batch screen updates to one per frame while tokens stream in.
    let pending: string | null = null;
    let frame = 0;
    const flush = () => { frame = 0; if (pending !== null) { const t = pending; pending = null; patchLast((m) => ({ ...m, content: t })); } };

    const result = await send(body, {
      onText: (full) => { pending = full; if (!frame) frame = requestAnimationFrame(flush); },
      onStatus: (status) => patchLast((m) => ({ ...m, statusText: status || undefined })),
      onMeta: (chunk) => {
        if (chunk.conversationId && chunk.conversationId !== conversationId) {
          setConversationId(chunk.conversationId);
          remember(LAST_CONVERSATION_KEY, chunk.conversationId);
          // The URL follows the new conversation without remounting this view.
          window.history.replaceState(null, "", `/chat/${chunk.conversationId}`);
        }
        if (chunk.model) patchLast((m) => ({ ...m, model: chunk.model }));
        if (chunk.userContent) {
          // The saved question now carries the image notes ("What the AI saw").
          const saved = chunk.userContent;
          setMessages((prev) => {
            const i = prev.findLastIndex((m) => m.role === "user");
            if (i < 0) return prev;
            const next = prev.slice();
            next[i] = { ...prev[i], content: saved };
            return next;
          });
        }
        if (chunk.title) setTitle(chunk.title);
        queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
      },
    });
    if (frame) cancelAnimationFrame(frame);
    flush();
    patchLast((m) => ({
      ...m,
      content: result.text || m.content,
      statusText: undefined,
      status: result.error ? "error" : result.aborted ? (result.text ? "stopped" : undefined) : undefined,
      error: result.error ?? undefined,
    }));
    if (result.aborted && !result.text) setMessages((prev) => (prev.at(-1)?.role === "assistant" && !prev.at(-1)!.content ? prev.slice(0, -1) : prev));
    queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
    if (researchMode && result.text && !result.error && !result.aborted) await saveToResearch(question, result.text);
    composer.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, conversationId, model, searchMode, docs, researchMode, send, queryClient]);

  const onSend = () => {
    const text = input.trim();
    if ((!text && !images.length) || streaming || uploading) return;
    setInput("");
    const sent = images;
    setImages([]);
    void run({ text, images: sent });
  };

  const retry = () => { if (!streaming) void run({ regenerate: true }); };

  const changeModel = (id: string) => {
    setModel(id);
    remember(MODEL_KEY, id);
    if (conversationId) api.patch(`/chat/conversations/${conversationId}`, { model: id }).catch(() => { /* sent again with the next message */ });
  };

  /** Images are shrunk here and sent with the next message; documents are read here, in memory. */
  async function attach(files: File[]) {
    setUploadError(null);
    const pictures = files.filter(isImageFile);
    const documents = files.filter((f) => !isImageFile(f));
    if (pictures.length) await attachImages(pictures);
    if (documents.length) await attachDocuments(documents);
  }

  async function attachImages(files: File[]) {
    const room = MAX_IMAGES - images.length;
    if (room <= 0) { setUploadError(`Up to ${MAX_IMAGES} images per message.`); return; }
    setUploading(true);
    const ready: AttachedImage[] = [];
    let error: string | null = files.length > room ? `Up to ${MAX_IMAGES} images per message: added the first ${room}.` : null;
    for (const file of files.slice(0, room)) {
      try {
        const img = await prepareImage(file);
        ready.push({ ...img, ocr: readImageText(img.dataUrl) }); // starts in the background
      }
      catch (err) { error = err instanceof Error ? err.message : "Could not attach this image."; }
    }
    setImages((prev) => [...prev, ...ready].slice(0, MAX_IMAGES));
    if (error) setUploadError(error);
    setUploading(false);
    composer.current?.focus();
  }

  /** Any number of documents, of any size the device can hold: read one at a time, never uploaded. */
  async function attachDocuments(files: File[]) {
    setUploading(true);
    const errors: string[] = [];
    for (const [n, file] of files.entries()) {
      const label = files.length > 1 ? `Reading ${file.name} (${n + 1} of ${files.length})` : `Reading ${file.name}`;
      setProgress(label);
      try {
        const doc = await readDocument(file, (p) => setProgress(`${label} · ${Math.round(p * 100)}%`));
        setDocs((prev) => [...prev, doc]);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Couldn't read ${file.name}.`);
      }
    }
    setProgress(null);
    if (errors.length) setUploadError(errors.join(" "));
    setUploading(false);
    composer.current?.focus();
  }

  /** Back to an empty new chat, in this view. */
  function resetToNew() {
    setConversationId(null);
    setTitle("New chat");
    setMessages([]);
    setInput("");
    setDocs([]);
    setImages([]);
    setLoadError(null);
    atBottom.current = true;
    setShowJump(false);
  }

  const newChat = (opts: { replace?: boolean } = {}) => {
    stop();
    remember(LAST_CONVERSATION_KEY, null);
    if (initialId) { // another page: /chat mounts (or shows) a new-chat view
      if (opts.replace) router.replace("/chat");
      else router.push("/chat");
      return;
    }
    // Already the /chat view: reset in place (the route is the same).
    resetToNew();
    window.history.replaceState(null, "", "/chat");
    composer.current?.focus();
  };

  // Next keeps visited routes alive: when the /chat view is shown again (its
  // effects re-run) while it still holds an earlier conversation, start fresh.
  // (A first reply moves the URL to /chat/<id> before this runs, so that is not reset.)
  useEffect(() => {
    // Syncing with the URL, which only the browser knows: a reset here is the point.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!initialId && conversationId && window.location.pathname === "/chat") resetToNew();
  }, [initialId, conversationId]);

  const lastIndex = messages.length - 1;

  return (
    <section className="-mx-page-margin -mt-7 flex h-full min-h-0 flex-col">
      {/* Chat header: history, title, new chat */}
      <div className="flex shrink-0 items-center gap-1 border-b border-border px-2 py-1">
        <button type="button" onClick={() => setHistoryOpen(true)} aria-label="Open chat history" aria-haspopup="dialog" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-ink hover:bg-sheet focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">history</span>
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center font-headline text-title-md text-ink">{messages.length ? title : "New chat"}</h1>
        <button type="button" onClick={() => newChat()} aria-label="New chat" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-ink hover:bg-sheet focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">edit_square</span>
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={thread}
          onScroll={onScroll}
          role="log"
          aria-live="polite"
          aria-busy={streaming}
          aria-label="Conversation"
          className="flex min-h-0 flex-1 flex-col overflow-y-auto px-page-margin pt-5 pb-4"
        >
          {loading && <p className="py-10 text-center font-body text-body-md text-muted" role="status">Loading chat…</p>}
          {loadError && (
            <div role="alert" className="my-6 flex flex-col items-start gap-2 rounded-md border border-border bg-surface p-4">
              <p className="font-body text-body-md text-ink">{loadError}</p>
              <button type="button" onClick={() => newChat({ replace: true })} className="min-h-[44px] rounded-full bg-primary px-4 font-label text-label-md text-on-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">Start a new chat</button>
            </div>
          )}
          {!loading && !loadError && !messages.length && (
            <EmptyState name={userName} onPick={(p) => { if (!streaming) void run({ text: p }); }} />
          )}
          <div className="flex flex-col gap-6">
            {messages.map((m, i) =>
              m.role === "user" ? (
                <UserMessage key={m.id} message={m} />
              ) : (
                <AssistantMessage key={m.id} message={m} isLast={i === lastIndex} onRetry={i === lastIndex ? retry : undefined} />
              ),
            )}
          </div>
        </div>

        {showJump && (
          <button
            type="button"
            onClick={() => { atBottom.current = true; setShowJump(false); scrollToBottom(true); }}
            className="absolute bottom-3 left-1/2 inline-flex min-h-[36px] -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-surface px-3 font-label text-label-md text-ink shadow-md hover:bg-sheet focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_downward</span>
            Jump to latest
          </button>
        )}
      </div>

      <div className="shrink-0 px-page-margin pt-1 pb-2">
        <Composer
          ref={composer}
          value={input}
          onChange={setInput}
          onSend={onSend}
          onStop={stop}
          streaming={streaming}
          model={model}
          onModelChange={changeModel}
          searchMode={searchMode}
          onSearchMode={setSearchMode}
          researchMode={researchMode}
          onResearchMode={setResearchMode}
          documents={docs}
          onRemoveDocument={(id) => setDocs((prev) => prev.filter((d) => d.id !== id))}
          progress={progress}
          onAttach={attach}
          images={images}
          onRemoveImage={(i) => setImages((prev) => prev.filter((_, j) => j !== i))}
          uploading={uploading}
          uploadError={uploadError}
        />
        <p className="sr-only" aria-live="polite">{streaming ? `${modelLabel(model)} is replying` : ""}</p>
      </div>

      <HistorySheet
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        currentId={conversationId}
        onOpenConversation={(id) => { if (id !== conversationId) router.push(`/chat/${id}`); }}
        onNewChat={() => newChat()}
        onDeleted={(id) => {
          // The open chat is gone: close the sheet and leave it (replace, so Back doesn't return to it).
          if (id === conversationId) { setHistoryOpen(false); newChat({ replace: true }); }
        }}
        onRenamed={(id, t) => { if (id === conversationId) setTitle(t); }}
      />
    </section>
  );
}
