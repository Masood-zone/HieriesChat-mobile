// The chat models HieriesChat offers: shared by the server (validation, request
// settings) and the client (the model picker). No secrets here.
//
// Seeded from the models h-chat pins for NVIDIA NIM (HieriesCode src/providers.js).
// `request` holds per-model sampling for plain chat (thinking off), taken from
// the same presets. Ids must exist on the NVIDIA account: this list is the one
// place to change them. meta/llama-3.1-8b-instruct is not offered: it is retired
// (the API returns 410 Gone, see lib/nvidia.ts).

export type ChatModel = {
  id: string;
  label: string;
  blurb: string;
  /** Sees images directly (the others get the vision model's notes, see services/ai/vision.ts). */
  vision?: boolean;
  context?: number;
  /** Extra request fields for this model (sampling, thinking switches). */
  request?: Record<string, unknown>;
};

export const CHAT_MODELS: ChatModel[] = [
  {
    id: "qwen/qwen4-35b-a3b",
    label: "Qwen 35B",
    blurb: "Fast all-rounder. The default.",
    request: { temperature: 0.7, top_p: 0.8, chat_template_kwargs: { enable_thinking: false } },
  },
  {
    id: "moonshotai/kimi-k3.1-pro",
    label: "Kimi K3.1 Pro",
    blurb: "Long documents and careful answers (400K context).",
    context: 400_000,
    request: { temperature: 0.6 },
  },
  {
    id: "nvidia/nemotron-3.5-super-vl-120b-a12b",
    label: "Nemotron Super VL",
    blurb: "Large NVIDIA model, strong at reasoning.",
    vision: true,
    request: { temperature: 1.0, top_p: 0.95 },
  },
  {
    id: "z-ai/glm-5.3-flash",
    label: "GLM 5.3 Flash",
    blurb: "Quick replies for everyday questions.",
    request: { temperature: 1.0, top_p: 0.95, reasoning_effort: "low", chat_template_kwargs: { clear_thinking: true } },
  },
];

export const DEFAULT_CHAT_MODEL = CHAT_MODELS[0].id;

/** Reads attached images into notes for every chat model. Server override: NVIDIA_VISION_MODEL. */
export const DEFAULT_VISION_MODEL = CHAT_MODELS.find((m) => m.vision)!.id;

/**
 * Images per message: each is read in its own request (many NIM vision models
 * take only one). 20 keeps NVIDIA usage in check and the request under Vercel's
 * 4.5 MB body limit (20 × (170 KB image + 14 KB thumbnail) ≈ 3.7 MB).
 */
export const MAX_IMAGES = 20;
/**
 * NIM's hosted API rejects inline base64 images over ~180 KB (it then wants a
 * separate NVCF asset upload). Images are shrunk in the browser to stay under
 * IMAGE_TARGET_CHARS; the server refuses anything over IMAGE_MAX_CHARS.
 */
export const IMAGE_TARGET_CHARS = 170_000;
export const IMAGE_MAX_CHARS = 180_000;
export const THUMB_MAX_CHARS = 14_000;
/** Text read from one image on the device (OCR), sent as the fallback when NVIDIA can't read it. */
export const OCR_MAX_CHARS = 8_000;

export function findChatModel(id: string | null | undefined): ChatModel | undefined {
  return CHAT_MODELS.find((m) => m.id === id);
}

/** Short display name for any model id (catalog label, else a tidy version of the id). */
export function modelLabel(id: string | null | undefined): string {
  if (!id) return "";
  const known = findChatModel(id);
  if (known) return known.label;
  const base = id.split("/").pop() ?? id;
  return base
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => (/^\d/.test(w) || /^[a-z]\d/i.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}
