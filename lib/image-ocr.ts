"use client";

import { OCR_MAX_CHARS } from "@/lib/models";

// Reads the text in an image on the device (Tesseract OCR, in a web worker),
// with no NVIDIA involved. It runs in the background while the student types,
// and goes with the message as the fallback for when NVIDIA's image models (or
// their content-safety check) are down: the reply can still work from the
// words on a textbook page, worksheet or slide. The worker and English language
// data load from a CDN the first time (a few MB, then cached by the browser).

type OcrWorker = Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>>;

let worker: Promise<OcrWorker> | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;
let busy = 0;

function getWorker(): Promise<OcrWorker> {
  if (!worker) {
    worker = import("tesseract.js")
      .then(({ createWorker }) => createWorker("eng"))
      .catch((e) => { worker = null; throw e; });
  }
  return worker;
}

/** Free the worker's memory (tens of MB) once nothing has been read for a minute. */
function scheduleIdle() {
  clearTimeout(idle);
  idle = setTimeout(async () => {
    if (busy || !worker) return;
    const w = worker;
    worker = null;
    (await w.catch(() => null))?.terminate();
  }, 60_000);
}

/**
 * The text in an image, or "" when there is none worth sending (a photo, a
 * blurry shot) or OCR can't run on this device. Never throws.
 */
export async function readImageText(dataUrl: string): Promise<string> {
  busy++;
  clearTimeout(idle);
  try {
    const w = await getWorker();
    const { data } = await w.recognize(dataUrl);
    // Keep lines Tesseract is reasonably sure of; photos without text produce noise.
    const lines = (data.text ?? "")
      .split("\n")
      .map((l) => l.replace(/\s+/g, " ").trim())
      .filter((l) => (l.match(/[\p{L}\p{N}]/gu) ?? []).length >= 2);
    const text = lines.join("\n").trim();
    const letters = (text.match(/[\p{L}\p{N}]/gu) ?? []).length;
    if (data.confidence < 45 || letters < 8) return "";
    return text.slice(0, OCR_MAX_CHARS);
  } catch {
    return "";
  } finally {
    busy--;
    scheduleIdle();
  }
}

/** Resolves to `fallback` if `p` takes longer than `ms`. */
export function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);
}
