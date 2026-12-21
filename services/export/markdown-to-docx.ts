import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";

// Minimal markdown → .docx conversion for AI-generated documents.
// Supports: #/##/### headings, - /* bullets, numbered lines, --- rules,
// inline **bold**, *italic*, and `code` (rendered as plain text).

type InlineSegment = { text: string; bold?: boolean; italic?: boolean };

function parseInline(line: string): InlineSegment[] {
  // Strip code backticks and links → keep link text.
  const cleaned = line
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");

  const segments: InlineSegment[] = [];
  // **bold**, *italic* (bold first so ** isn't eaten by the italic rule)
  const regex = /\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: cleaned.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined) {
      segments.push({ text: match[1], bold: true });
    } else if (match[2] !== undefined) {
      segments.push({ text: match[2], italic: true });
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < cleaned.length) {
    segments.push({ text: cleaned.slice(lastIndex) });
  }
  return segments.length > 0 ? segments : [{ text: "" }];
}

function toRuns(segments: InlineSegment[]): TextRun[] {
  return segments.map(
    (s) =>
      new TextRun({
        text: s.text,
        bold: s.bold,
        italics: s.italic,
        font: "Calibri",
        size: 22, // 11pt in half-points
      }),
  );
}

export async function markdownToDocx(
  title: string,
  markdown: string,
): Promise<Buffer> {
  const lines = markdown.split(/\r?\n/);
  const children: Paragraph[] = [];

  // Document title
  children.push(
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { after: 300 },
      children: [
        new TextRun({
          text: title,
          bold: true,
          font: "Calibri",
          size: 44, // 22pt
        }),
      ],
    }),
  );

  for (const raw of lines) {
    const line = raw.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) continue; // blank lines → paragraph spacing via spacing props
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) continue; // horizontal rule

    const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      const level =
        heading[1].length === 1
          ? HeadingLevel.HEADING_1
          : heading[1].length === 2
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3;
      children.push(
        new Paragraph({
          heading: level,
          spacing: { before: 240, after: 120 },
          children: [
            new TextRun({
              text: heading[2],
              bold: true,
              font: "Calibri",
              size: heading[1].length === 1 ? 32 : heading[1].length === 2 ? 26 : 24,
            }),
          ],
        }),
      );
      continue;
    }

    const bullet = trimmed.match(/^[-*]\s+(.*)$/);
    if (bullet) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 60 },
          children: toRuns(parseInline(bullet[1])),
        }),
      );
      continue;
    }

    const numbered = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
    if (numbered) {
      children.push(
        new Paragraph({
          spacing: { after: 60 },
          indent: { left: 360 },
          children: [
            new TextRun({
              text: `${numbered[1]}.  `,
              font: "Calibri",
              size: 22,
            }),
            ...toRuns(parseInline(numbered[2])),
          ],
        }),
      );
      continue;
    }

    // Blockquote → indented italic
    const quote = trimmed.match(/^>\s?(.*)$/);
    if (quote) {
      children.push(
        new Paragraph({
          indent: { left: 360 },
          spacing: { after: 120 },
          children: parseInline(quote[1]).map(
            (s) =>
              new TextRun({
                text: s.text,
                bold: s.bold,
                italics: true,
                color: "555555",
                font: "Calibri",
                size: 22,
              }),
          ),
        }),
      );
      continue;
    }

    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: toRuns(parseInline(trimmed)),
      }),
    );
  }

  const doc = new Document({
    creator: "HieriesChat",
    title,
    sections: [{ children }],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}