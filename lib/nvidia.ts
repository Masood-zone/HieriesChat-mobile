import OpenAI from "openai";

export const nvidia = new OpenAI({
  baseURL: "https://integrate.api.nvidia.com/v1",
  apiKey: process.env.NVIDIA_API_KEY,
  dangerouslyAllowBrowser: true,
});

export type NVIDIAModel = "nvidia/nemotron-4-340b-instruct";
export const DEFAULT_MODEL: NVIDIAModel = "nvidia/nemotron-4-340b-instruct";