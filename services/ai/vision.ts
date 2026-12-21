import { nvidia } from "@/lib/nvidia";
import { DEFAULT_VISION_MODEL, findChatModel } from "@/lib/models";

// Image understanding for learning and research. Each image is read by a vision
// model in its own request (one image per request: many NIM vision models take
// no more), inline as a small data: URI (the browser has already shrunk it under
// NIM's ~180 KB inline limit, so the NVCF asset upload is never needed). The
// notes are saved with the message, so later turns, Regenerate and text-only
// models all work from them and the image is never uploaded again.

export const VISION_MODEL = process.env.NVIDIA_VISION_MODEL || DEFAULT_VISION_MODEL;

const STUDY_PROMPT = `You are reading an image a student attached to a study question. Write notes that let another assistant, who cannot see the image, help them fully.

- Say what kind of image it is (textbook page, handwritten notes, diagram, chart, table, screenshot, photo, slide, …).
- Transcribe ALL legible text exactly, keeping structure (headings, lists, numbering). Write equations and formulas in LaTeX ($…$).
- Diagrams: list every labelled part and how the parts connect. Charts: title, axes with units, series, key values and trends. Tables: reproduce them as Markdown tables.
- Name the subject and the key concepts shown.
- Mark anything blurry, cut off or unreadable as [unclear] instead of guessing.

Write only the notes, in Markdown. Do not answer the student's question.`;

export async function readImage(opts: {
  dataUrl: string;
  question?: string;
  signal?: AbortSignal;
}): Promise<string> {
  const extra = findChatModel(VISION_MODEL)?.request ?? {};
  const question = opts.question?.trim();
  const res = await nvidia.chat.completions.create(
    {
      ...extra,
      model: VISION_MODEL,
      temperature: 0.2,
      max_tokens: 1500,
      stream: false,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: question ? `${STUDY_PROMPT}\n\nThe student's question (for context): ${question.slice(0, 2000)}` : STUDY_PROMPT },
            { type: "image_url", image_url: { url: opts.dataUrl } },
          ],
        },
      ],
    },
    { signal: opts.signal, timeout: 45_000, maxRetries: 1 },
  );
  const notes = (res.choices[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  if (!notes) throw new Error("The vision model returned no notes");
  return notes;
}

/** Reads at a time: NIM rate-limits per key, so a 20-image message is read in waves. */
const CONCURRENCY = 4;

/** Read several images, a few at a time; a failed one becomes a short note instead of failing the message. */
export async function readImages(
  images: { dataUrl: string; name: string }[],
  question: string | undefined,
  signal?: AbortSignal,
  onProgress?: (done: number) => void,
): Promise<{ name: string; notes: string; ok: boolean }[]> {
  const results = new Array<{ name: string; notes: string; ok: boolean }>(images.length);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < images.length) {
      const i = next++;
      const img = images[i];
      try {
        results[i] = { name: img.name, notes: await readImage({ dataUrl: img.dataUrl, question, signal }), ok: true };
      } catch (e) {
        const reason = e instanceof Error ? e.message.slice(0, 200) : "unknown error";
        results[i] = { name: img.name, notes: `[This image could not be read: ${reason}]`, ok: false };
      }
      onProgress?.(++done);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, images.length) }, worker));
  return results;
}
