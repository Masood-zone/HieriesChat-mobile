"use client";

// Reads documents on the device, in memory: nothing is uploaded or stored.
// Only the passages relevant to a question are later sent to the server (see
// lib/document-search.ts). So there is no upload size limit: the only limit is
// what the phone or computer can hold in memory.

export type ReadDocument = {
  id: string;
  name: string;
  format: "pdf" | "docx" | "text";
  text: string;
  words: number;
  /** Bytes of the original file. */
  size: number;
};

const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|xml|html?|rtf|tex|log|ya?ml|ini|srt|vtt|py|js|ts|tsx|jsx|java|c|cpp|h|cs|go|rs|rb|php|sql|sh|css)$/i;

export function documentKind(file: File): ReadDocument["format"] | null {
  const name = file.name.toLowerCase();
  if (file.type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || name.endsWith(".docx")) return "docx";
  if (file.type.startsWith("text/") || file.type === "application/json" || TEXT_EXT.test(name)) return "text";
  return null;
}

export const DOCUMENT_ACCEPT = ".pdf,.docx,.txt,.md,.csv,.tsv,.json,.xml,.html,.htm,.tex,.rtf,text/*";

/** Streams a text file through a decoder, so it is never held twice in memory. */
async function readText(file: File, onProgress?: (p: number) => void): Promise<string> {
  const decoder = new TextDecoder();
  const reader = file.stream().getReader();
  const parts: string[] = [];
  let done = 0;
  while (true) {
    const { value, done: end } = await reader.read();
    if (end) break;
    parts.push(decoder.decode(value, { stream: true }));
    done += value.byteLength;
    onProgress?.(file.size ? done / file.size : 1);
  }
  parts.push(decoder.decode());
  return parts.join("");
}

async function readPdf(file: File, onProgress?: (p: number) => void): Promise<string> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  const pages: string[] = [];
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      pages.push(
        content.items
          .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : ""))
          .join("")
          .replace(/[ \t]+\n/g, "\n"),
      );
      page.cleanup();
      onProgress?.(i / pdf.numPages);
    }
  } finally {
    await pdf.cleanup();
  }
  return pages.join("\n\n");
}

async function readDocx(file: File): Promise<string> {
  const mammoth = (await import("mammoth")).default;
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return result.value;
}

export async function readDocument(file: File, onProgress?: (p: number) => void): Promise<ReadDocument> {
  const format = documentKind(file);
  if (!format) throw new Error(`${file.name}: this file type can't be read. Use PDF, DOCX or a text file.`);
  let text: string;
  try {
    text = format === "pdf" ? await readPdf(file, onProgress) : format === "docx" ? await readDocx(file) : await readText(file, onProgress);
  } catch (e) {
    if (e instanceof RangeError || (e instanceof Error && /memory|allocation/i.test(e.message)))
      throw new Error(`${file.name} is too large for this device's memory. Try splitting it into smaller files.`);
    throw new Error(`Couldn't read ${file.name}. It may be damaged or password-protected.`);
  }
  text = text.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!text) throw new Error(`${file.name}: no readable text found (a scanned PDF has no text layer; attach the pages as images instead).`);
  return {
    id: Math.random().toString(36).slice(2),
    name: file.name,
    format,
    text,
    words: text.split(/\s+/).length,
    size: file.size,
  };
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}
