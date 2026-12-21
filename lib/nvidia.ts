import OpenAI from "openai";

// Server-only: never import this module from a "use client" file.
//
// The OpenAI client throws at construction time when no API key is set, which
// would crash the whole app at import time. Use a placeholder instead so the
// failure surfaces as a normal AI error on the request that needs it.
const apiKey = process.env.NVIDIA_API_KEY;

export const nvidia = new OpenAI({
  baseURL: "https://integrate.api.nvidia.com/v1",
  apiKey: apiKey && apiKey.length > 0 ? apiKey : "missing-nvidia-api-key",
});

// "nvidia/nemotron-4-340b-instruct" was retired from the NVIDIA NIM catalog.
// Override with NVIDIA_MODEL in the environment if you want a different model.
export type NVIDIAModel = string;
export const DEFAULT_MODEL: NVIDIAModel =
  process.env.NVIDIA_MODEL ?? "meta/llama-3.1-8b-instruct";