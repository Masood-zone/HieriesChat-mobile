import OpenAI from "openai";

// Server-only: never import this module from a "use client" file.
//
// The OpenAI client throws at construction time when no API key is set, which
// would crash the whole app at import time. Use a placeholder instead so the
// failure surfaces as a normal AI error on the request that needs it.
const apiKey = process.env.NVIDIA_API_KEY;

export const nvidia = new OpenAI({
  // NVIDIA_BASE_URL points at another OpenAI-compatible server (a local mock in tests).
  baseURL: process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1",
  apiKey: apiKey && apiKey.length > 0 ? apiKey : "missing-nvidia-api-key",
});

// Retired models (do not use — the API returns 410 Gone):
//   "nvidia/nemotron-4-340b-instruct", "meta/llama-3.1-8b-instruct" (EOL 2026-08-26)
// Override with NVIDIA_MODEL in the environment if you want a different model.
// Run `GET https://integrate.api.nvidia.com/v1/models` to list what your key can access.
export type NVIDIAModel = string;
export const DEFAULT_MODEL: NVIDIAModel =
  process.env.NVIDIA_MODEL ?? "qwen/qwen4-35b-a3b";