// Image notes: what a vision model read from an image the user attached. They
// are saved inside the user message as <image-notes> blocks, so every model
// (text-only ones too) and every later turn works from text, and the image is
// never sent to NVIDIA again. Shared by the server and the client: no secrets.

const BLOCK = /\n*<image-notes index="(\d+)" name="([^"]*)">\n?([\s\S]*?)\n?<\/image-notes>/g;

export type ImageNote = { index: number; name: string; notes: string };

const attr = (s: string) => s.replace(/["<>\n]/g, " ").slice(0, 120);

/** The user's text followed by one notes block per image. */
export function withImageNotes(text: string, notes: ImageNote[]): string {
  const blocks = notes.map(
    (n) => `<image-notes index="${n.index}" name="${attr(n.name)}">\n${n.notes.replace(/<\/?image-notes[^>]*>/g, "")}\n</image-notes>`,
  );
  return [text.trim(), ...blocks].filter(Boolean).join("\n\n");
}

/** The text the user typed, without the notes blocks. */
export function stripImageNotes(content: string): string {
  return content.replace(BLOCK, "").trim();
}

export function extractImageNotes(content: string): ImageNote[] {
  return [...content.matchAll(BLOCK)].map((m) => ({ index: Number(m[1]), name: m[2], notes: m[3].trim() }));
}

export const hasImageNotes = (content: string) => content.includes("<image-notes ");
