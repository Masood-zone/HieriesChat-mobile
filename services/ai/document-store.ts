import { randomUUID } from "crypto";

// In-memory cache of parsed documents for the duration of a chat session.
// Nothing is persisted to disk or the database; entries expire after 30
// minutes and the cache is capped to keep memory bounded.

export type StoredDocument = {
  id: string;
  text: string;
  format: "pdf" | "docx" | "txt";
  fileName: string;
  userId: string;
  createdAt: number;
};

const TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_ENTRIES = 50;

const store = new Map<string, StoredDocument>();

function sweep(): void {
  const now = Date.now();
  for (const [id, doc] of store) {
    if (now - doc.createdAt > TTL_MS) store.delete(id);
  }
  // Evict oldest entries if still over capacity.
  if (store.size > MAX_ENTRIES) {
    const sorted = [...store.entries()].sort(
      (a, b) => a[1].createdAt - b[1].createdAt,
    );
    for (const [id] of sorted.slice(0, store.size - MAX_ENTRIES)) {
      store.delete(id);
    }
  }
}

export function storeDocument(
  doc: Omit<StoredDocument, "id" | "createdAt">,
): string {
  sweep();
  const id = randomUUID();
  store.set(id, { ...doc, id, createdAt: Date.now() });
  return id;
}

export function getDocument(id: string): StoredDocument | null {
  sweep();
  const doc = store.get(id);
  if (!doc) return null;
  if (Date.now() - doc.createdAt > TTL_MS) {
    store.delete(id);
    return null;
  }
  return doc;
}

export function deleteDocument(id: string): void {
  store.delete(id);
}