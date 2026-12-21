import PDFDocument from "pdfkit";

// Minimal markdown → PDF rendering with pdfkit's built-in Helvetica fonts
// (no external font files, so it works on serverless runtimes).

function stripInline(text: string): string {
  return text
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1");
}

export function markdownToPdf(
  title: string,
  markdown: string,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 56, bottom: 56, left: 56, right: 56 },
      bufferPages: true,
      info: {
        Title: title,
        Author: "HieriesChat",
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    // Title
    doc.font("Helvetica-Bold").fontSize(20).text(stripInline(title), {
      width: pageWidth,
    });
    doc.moveDown(0.8);

    const lines = markdown.split(/\r?\n/);

    for (const raw of lines) {
      const trimmed = raw.trim();

      if (!trimmed) {
        doc.moveDown(0.4);
        continue;
      }
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        const y = doc.y + 4;
        doc
          .moveDown(0.3)
          .lineWidth(0.5)
          .strokeColor("#B8963E")
          .moveTo(doc.page.margins.left, y)
          .lineTo(doc.page.margins.left + pageWidth, y)
          .stroke();
        doc.moveDown(0.4);
        continue;
      }

      const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
      if (heading) {
        const size = heading[1].length === 1 ? 16 : heading[1].length === 2 ? 13 : 11.5;
        doc.moveDown(0.5);
        doc
          .font("Helvetica-Bold")
          .fontSize(size)
          .fillColor("#14213D")
          .text(stripInline(heading[2]), { width: pageWidth });
        doc.moveDown(0.25);
        doc.font("Helvetica").fontSize(10.5).fillColor("#000000");
        continue;
      }

      const bullet = trimmed.match(/^[-*]\s+(.*)$/);
      if (bullet) {
        doc
          .font("Helvetica")
          .fontSize(10.5)
          .fillColor("#000000")
          .text(`•  ${stripInline(bullet[1])}`, {
            width: pageWidth,
            indent: 14,
            lineGap: 3,
          });
        continue;
      }

      const numbered = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
      if (numbered) {
        doc
          .font("Helvetica")
          .fontSize(10.5)
          .fillColor("#000000")
          .text(`${numbered[1]}.  ${stripInline(numbered[2])}`, {
            width: pageWidth,
            indent: 14,
            lineGap: 3,
          });
        continue;
      }

      const quote = trimmed.match(/^>\s?(.*)$/);
      if (quote) {
        doc
          .font("Helvetica-Oblique")
          .fontSize(10.5)
          .fillColor("#555555")
          .text(stripInline(quote[1]), {
            width: pageWidth - 20,
            indent: 20,
            lineGap: 3,
          });
        doc.font("Helvetica").fillColor("#000000");
        continue;
      }

      doc
        .font("Helvetica")
        .fontSize(10.5)
        .fillColor("#000000")
        .text(stripInline(trimmed), { width: pageWidth, lineGap: 3 });
    }

    doc.end();
  });
}