import { APIError } from "openai";
import { nvidia } from "@/lib/nvidia";
import { DEFAULT_VISION_MODEL, findChatModel } from "@/lib/models";

// Image understanding for learning and research. Each image is read by a vision
// model in its own request (one image per request: many NIM vision models take
// no more), inline as a small data: URI (the browser has already shrunk it under
// NIM's ~180 KB inline limit, so the NVCF asset upload is never needed). The
// notes are saved with the message, so later turns, Regenerate and text-only
// models all work from them and the image is never uploaded again.
//
// NVIDIA's hosted API screens every image with a content-safety model before
// the vision model sees it, and that step fails on its own at times ("503
// content safety screening is temporarily unavailable"), as do busy models.
// So a read is layered:
//   1. retry transient failures (429/5xx/timeouts) with backoff;
//   2. then try the next vision model: NVIDIA_VISION_FALLBACKS, else vision
//      models found in the key's /v1/models list;
//   3. if every model fails, use the text the browser read from the image
//      on the device (OCR, lib/image-ocr.ts), which needs no NVIDIA at all.

export const VISION_MODEL = process.env.NVIDIA_VISION_MODEL || DEFAULT_VISION_MODEL;

/** Ids that look like image-capable chat models in a /v1/models list. */
const VISION_ID = /(^|[-_/.])(vl|vlm|vision|multimodal|omni|maverick|scout|pixtral)([-_/.]|$)|gemma-?[34]|phi-4-multimodal|kimi-k2\.5/i;
/** Image models that are not chat models (safety classifiers, embedders, parsers…). */
const NOT_CHAT = /safety|guard|embed|retriev|rerank|parse|ocr|detect|segment|clip|siglip|reward|paddle|cosmos|diffusion|flux|edify/i;
const MAX_FALLBACKS = 3;

let discovered: { at: number; ids: string[] } | null = null;

/** Vision models the key can use, from /v1/models (cached for an hour; empty if the list fails). */
async function discoverVisionModels(): Promise<string[]> {
  if (discovered && Date.now() - discovered.at < 3_600_000) return discovered.ids;
  try {
    const ids: string[] = [];
    for await (const m of nvidia.models.list({ timeout: 8_000, maxRetries: 0 })) ids.push(m.id);
    const vision = ids.filter((id) => VISION_ID.test(id) && !NOT_CHAT.test(id));
    discovered = { at: Date.now(), ids: vision };
  } catch {
    discovered = { at: Date.now() - 3_000_000, ids: [] }; // try the list again in ~10 minutes
  }
  return discovered.ids;
}

/** The primary vision model, then up to MAX_FALLBACKS others. */
export async function visionModels(): Promise<string[]> {
  const configured = (process.env.NVIDIA_VISION_FALLBACKS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const others = configured.length ? configured : await discoverVisionModels();
  return [...new Set([VISION_MODEL, ...others])].slice(0, 1 + MAX_FALLBACKS);
}

const statusOf = (e: unknown) => (e instanceof APIError ? e.status : undefined);

/** Worth retrying the same model: rate limits, server errors, timeouts, dropped connections. */
function transient(e: unknown): boolean {
  const status = statusOf(e);
  if (status === undefined) return !(e instanceof Error && e.name === "AbortError");
  return status === 408 || status === 409 || status === 429 || status >= 500;
}

/** A short reason a student can understand. */
export function friendlyReason(e: unknown): string {
  const status = statusOf(e);
  const msg = e instanceof Error ? e.message : String(e);
  if (/safety|screen/i.test(msg)) return "NVIDIA's image safety check was unavailable";
  if (status === 429) return "NVIDIA's image models were busy (rate limit)";
  if (status === 401 || status === 403) return "the NVIDIA key can't use the image models";
  if (status === 404 || status === 410) return "the image model isn't available on this NVIDIA key";
  if (status === 413) return "the image was too large for NVIDIA";
  if (status !== undefined && status >= 500) return "NVIDIA's image models were unavailable";
  if (/timed? ?out/i.test(msg)) return "NVIDIA's image models took too long";
  return "the image models returned an error";
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); reject(signal.reason); }, { once: true });
  });

const STUDY_PROMPT = `You are reading an image a student attached to a study question. Write notes that let another assistant, who cannot see the image, help them fully.

- Say what kind of image it is (textbook page, handwritten notes, diagram, chart, table, screenshot, photo, slide, …).
- Transcribe ALL legible text exactly, keeping structure (headings, lists, numbering). Write equations and formulas in LaTeX ($…$).
- Diagrams: list every labelled part and how the parts connect. Charts: title, axes with units, series, key values and trends. Tables: reproduce them as Markdown tables.
- Name the subject and the key concepts shown.
- Mark anything blurry, cut off or unreadable as [unclear] instead of guessing.

Write only the notes, in Markdown. Do not answer the student's question.`;

/** One request to one model. */
async function askModel(model: string, dataUrl: string, question: string | undefined, signal?: AbortSignal): Promise<string> {
  const extra = findChatModel(model)?.request ?? {};
  const q = question?.trim();
  const res = await nvidia.chat.completions.create(
    {
      ...extra,
      model,
      temperature: 0.2,
      max_tokens: 1500,
      stream: false,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: q ? `${STUDY_PROMPT}\n\nThe student's question (for context): ${q.slice(0, 2000)}` : STUDY_PROMPT },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    },
    // Retries are handled below, so a failing model hands over quickly.
    { signal, timeout: 40_000, maxRetries: 0 },
  );
  const notes = (res.choices[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  if (!notes) throw new Error("The vision model returned no notes");
  return notes;
}

const BACKOFF_MS = [1_000, 3_000]; // up to 3 tries per model
const BUDGET_MS = 110_000; // per image, across every model and retry

/**
 * Read one image: retry transient failures with backoff, then fall back to
 * other vision models. Throws the last error when every model has failed.
 */
export async function readImage(opts: {
  dataUrl: string;
  question?: string;
  signal?: AbortSignal;
  onRetry?: (info: { model: string; attempt: number; reason: string }) => void;
}): Promise<{ notes: string; model: string }> {
  const started = Date.now();
  let last: unknown = new Error("No vision model configured");
  for (const model of await visionModels()) {
    for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt++) {
      if (opts.signal?.aborted) throw last;
      try {
        return { notes: await askModel(model, opts.dataUrl, opts.question, opts.signal), model };
      } catch (e) {
        last = e;
        if (opts.signal?.aborted || !transient(e) || attempt === BACKOFF_MS.length) break; // next model
        if (Date.now() - started + BACKOFF_MS[attempt] > BUDGET_MS) break;
        opts.onRetry?.({ model, attempt: attempt + 1, reason: friendlyReason(e) });
        await sleep(BACKOFF_MS[attempt], opts.signal).catch(() => {});
      }
    }
    if (Date.now() - started > BUDGET_MS) break;
  }
  throw last;
}

export type ImageRead = { name: string; notes: string; ok: boolean; source: "vision" | "ocr" | "none"; model?: string };

/** Reads at a time: NIM rate-limits per key, so a 20-image message is read in waves. */
const CONCURRENCY = 4;

/**
 * Read several images, a few at a time. An image no model could read falls
 * back to the text read from it on the device (OCR), or else a short note,
 * instead of failing the message.
 */
export async function readImages(
  images: { dataUrl: string; name: string; ocrText?: string }[],
  question: string | undefined,
  signal?: AbortSignal,
  onProgress?: (event: { done: number } | { retrying: string }) => void,
): Promise<ImageRead[]> {
  const results = new Array<ImageRead>(images.length);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < images.length) {
      const i = next++;
      const img = images[i];
      try {
        const r = await readImage({
          dataUrl: img.dataUrl, question, signal,
          onRetry: ({ reason }) => onProgress?.({ retrying: reason }),
        });
        results[i] = { name: img.name, notes: r.notes, ok: true, source: "vision", model: r.model };
      } catch (e) {
        const reason = friendlyReason(e);
        const ocr = img.ocrText?.trim();
        results[i] = ocr
          ? {
              name: img.name, ok: false, source: "ocr",
              notes: `[No visual description: ${reason}. The text below was read from the image on the device, so layout, diagrams and pictures are not described.]\n\n${ocr}`,
            }
          : { name: img.name, ok: false, source: "none", notes: `[This image could not be read: ${reason}. Try sending it again in a minute.]` };
      }
      onProgress?.({ done: ++done });
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, images.length) }, worker));
  return results;
}
