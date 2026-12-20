import { extractText } from "unpdf";
import mammoth from "mammoth";

export type ParsedDocument = {
  text: string;
  format: "pdf" | "docx" | "txt";
};

export async function parseDocument(
  buffer: Buffer,
  mimeType: string,
): Promise<ParsedDocument> {
  if (mimeType === "application/pdf") {
    const data = await extractText(buffer);
    const text: string = Array.isArray(data.text) ? data.text.join("\n") : data.text;
    return { text, format: "pdf" };
  }

  if (
    mimeType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value, format: "docx" };
  }

  // Treat everything else as plain text
  return { text: buffer.toString("utf-8"), format: "txt" };
}