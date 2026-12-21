// Finds the passages of attached documents that matter for a question. Runs in
// the browser: documents are read on the device and only these passages are
// sent to the server, so a file of any size never has to be uploaded, and the
// AI sees the relevant parts of a long document instead of only its start.
// Pure functions, no secrets: safe on both sides.

export type SearchableDoc = {
  name: string;
  text: string;
};

export type Passage = { name: string; excerpt: string };

const CHUNK = 1200;
const OVERLAP = 150;

/** Chunk budget sent per message; models with a long context get more. */
export function passageBudget(context?: number): number {
  return context && context >= 100_000 ? 48_000 : 16_000;
}
/** The server refuses more document text than this in one request. */
export const MAX_DOCUMENT_CONTEXT_CHARS = 60_000;

const STOP = new Set(
  "a an and are as at be but by can do does for from has have how i in is it its me my of on or our so that the their them then there these this to was we were what when where which who why will with you your about into than also not no yes please explain tell give show".split(
    " ",
  ),
);

export function terms(text: string): string[] {
  return [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter((t) => !STOP.has(t)))].slice(0, 24);
}

type Chunk = { doc: number; index: number; start: number; text: string; lower: string };
type RawChunk = Omit<Chunk, "doc">;

// Chunking a long document is the slow part: done once per document object.
const chunkCache = new WeakMap<SearchableDoc, RawChunk[]>();

function chunksOf(doc: SearchableDoc, docIndex: number): Chunk[] {
  let raw = chunkCache.get(doc);
  if (!raw || raw.length === 0) { raw = chunk(doc.text); chunkCache.set(doc, raw); }
  return raw.map((c) => ({ ...c, doc: docIndex }));
}

function chunk(t: string): RawChunk[] {
  const out: RawChunk[] = [];
  for (let start = 0, index = 0; start < t.length; start += CHUNK - OVERLAP, index++) {
    let end = Math.min(t.length, start + CHUNK);
    // Prefer ending at a paragraph or sentence break.
    if (end < t.length) {
      // Search only inside this window (a whole-text lastIndexOf is quadratic on huge files).
      const win = t.slice(start, end);
      const para = win.lastIndexOf("\n\n");
      const sentence = win.lastIndexOf(". ");
      if (para > CHUNK / 2) end = start + para;
      else if (sentence > CHUNK / 2) end = start + sentence + 1;
    }
    const text = t.slice(start, end);
    out.push({ index, start, text, lower: text.toLowerCase() });
    if (end >= t.length) break;
    start = end - CHUNK; // the loop adds CHUNK - OVERLAP: the next chunk starts OVERLAP before this end
  }
  return out;
}

function count(hay: string, needle: string): number {
  let n = 0;
  for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + needle.length)) n++;
  return n;
}

/** Evenly spread samples of a text: the start, then slices through the rest. */
export function overviewExcerpt(text: string, budget: number): string {
  if (text.length <= budget) return text;
  const head = Math.floor(budget * 0.4);
  const parts = [text.slice(0, head)];
  const slices = 8;
  const size = Math.floor((budget - head) / slices);
  for (let i = 1; i <= slices; i++) {
    const at = Math.floor((text.length - size) * (i / slices));
    parts.push(text.slice(at, at + size));
  }
  return parts.join("\n[…]\n");
}

/**
 * The passages most relevant to `query` across all docs, within `budget`
 * characters, shared fairly between documents and kept in reading order. Short
 * documents are sent whole; with no useful query, each document is sampled.
 */
export function selectPassages(docs: SearchableDoc[], query: string, budget: number): Passage[] {
  const live = docs.filter((d) => d.text.trim());
  if (!live.length) return [];
  const total = live.reduce((n, d) => n + d.text.length, 0);
  if (total <= budget) return live.map((d) => ({ name: d.name, excerpt: d.text }));

  const q = terms(query);
  const perDoc = Math.floor(budget / live.length);
  if (!q.length) return live.map((d) => ({ name: d.name, excerpt: overviewExcerpt(d.text, perDoc) }));

  const chunks = live.flatMap((d, i) => chunksOf(d, i));
  // Inverse document frequency over chunks: rare words count more.
  const idf = new Map<string, number>();
  for (const term of q) {
    let df = 0;
    for (const c of chunks) if (c.lower.includes(term)) df++;
    idf.set(term, df ? Math.log(1 + chunks.length / df) : 0);
  }
  const scored = chunks
    .map((c) => {
      let s = 0;
      let distinct = 0;
      for (const term of q) {
        const tf = count(c.lower, term);
        if (tf) { distinct++; s += (1 + Math.log(tf)) * idf.get(term)!; }
      }
      return { c, s: s * (1 + distinct / q.length) };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);

  const picked = new Map<number, Chunk[]>();
  const used = new Map<number, number>();
  let spent = 0;
  // Each document's opening chunk (title, abstract, contents) is always useful context.
  for (const c of chunks) if (c.index === 0 && spent + c.text.length <= budget) {
    picked.set(c.doc, [c]); used.set(c.doc, c.text.length); spent += c.text.length;
  }
  for (const { c } of scored) {
    if (spent + c.text.length > budget) continue;
    if (c.index === 0) continue;
    // Fair share first; leftovers go to the best chunks wherever they are.
    if ((used.get(c.doc) ?? 0) + c.text.length > perDoc && spent < budget * 0.8) continue;
    picked.set(c.doc, [...(picked.get(c.doc) ?? []), c]);
    used.set(c.doc, (used.get(c.doc) ?? 0) + c.text.length);
    spent += c.text.length;
  }
  // A document with no matches still contributes a sample, if room is left.
  return live.map((d, i) => {
    const list = (picked.get(i) ?? []).sort((a, b) => a.start - b.start);
    const excerpt = list.length > 1 || scored.some((x) => x.c.doc === i)
      ? list.map((c) => c.text.trim()).join("\n[…]\n")
      : overviewExcerpt(d.text, Math.min(perDoc, Math.max(0, budget - spent) + (used.get(i) ?? 0)));
    return { name: d.name, excerpt };
  }).filter((p) => p.excerpt.trim());
}
