"use client";

import { IMAGE_TARGET_CHARS, THUMB_MAX_CHARS } from "@/lib/models";

// Shrinks a photo or screenshot in the browser so it can go to NVIDIA NIM
// inline: NIM's hosted API refuses base64 images over ~180 KB (it then wants a
// separate asset upload). A phone photo of a textbook page is several MB; at
// 1600 px and JPEG quality ~0.8 it is usually 100-170 KB and still legible.

export type PreparedImage = {
  name: string;
  dataUrl: string; // data:image/jpeg;base64,…, ≤ IMAGE_TARGET_CHARS
  thumbUrl: string; // ≤ THUMB_MAX_CHARS, for display and history
  width: number;
  height: number;
};

const MAX_EDGE = 1600;
const MIN_EDGE = 480;
const THUMB_EDGE = 320;

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // Some browsers decode formats (e.g. HEIC on Safari) only through <img>.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function render(source: CanvasImageSource, srcW: number, srcH: number, edge: number, quality: number) {
  const scale = Math.min(1, edge / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  // JPEG has no transparency: put transparent PNGs (diagrams, screenshots) on white.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  return { dataUrl: canvas.toDataURL("image/jpeg", quality), w, h };
}

/** Fit under `maxChars`: lower the quality first, then the size. */
function fit(source: CanvasImageSource, srcW: number, srcH: number, startEdge: number, minEdge: number, maxChars: number) {
  let edge = startEdge;
  while (true) {
    for (const q of [0.85, 0.75, 0.65, 0.55]) {
      const out = render(source, srcW, srcH, edge, q);
      if (out.dataUrl.length <= maxChars) return out;
    }
    if (edge <= minEdge) break;
    edge = Math.max(minEdge, Math.round(edge * 0.8));
  }
  const last = render(source, srcW, srcH, minEdge, 0.45);
  if (last.dataUrl.length <= maxChars) return last;
  throw new Error("This image is too detailed to send. Try cropping it.");
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await decode(file);
  } catch {
    throw new Error("This image format isn't supported on this device. Try a JPEG or PNG.");
  }
  try {
    const srcW = "naturalWidth" in source ? source.naturalWidth : source.width;
    const srcH = "naturalHeight" in source ? source.naturalHeight : source.height;
    if (!srcW || !srcH) throw new Error("This image looks empty.");
    const main = fit(source, srcW, srcH, MAX_EDGE, MIN_EDGE, IMAGE_TARGET_CHARS);
    const thumb = fit(source, srcW, srcH, THUMB_EDGE, 96, THUMB_MAX_CHARS - 2000);
    return { name: file.name || "image", dataUrl: main.dataUrl, thumbUrl: thumb.dataUrl, width: main.w, height: main.h };
  } finally {
    if ("close" in source) source.close();
  }
}

export const isImageFile = (file: File) =>
  file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif|bmp|avif)$/i.test(file.name);
