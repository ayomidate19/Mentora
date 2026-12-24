// Rebuilds public/samples/how-memory-works.pdf from the TXT version.
import { readFile, writeFile } from "node:fs/promises";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const dir = new URL("../public/samples/", import.meta.url);
const text = await readFile(new URL("how-memory-works.txt", dir), "utf8");
const pdf = await PDFDocument.create();
pdf.setTitle("How Memory Works");
const body = await pdf.embedFont(StandardFonts.Helvetica);
const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
const [W, H, M] = [595, 842, 64];
let page = pdf.addPage([W, H]);
let y = H - M;

text.trim().split(/\n\n/).forEach((block, index) => {
  const heading = /^\d\. /.test(block);
  for (const [n, source] of block.split("\n").entries()) {
    const title = index === 0 && n === 0;
    const font = title || heading ? bold : body;
    const size = title ? 26 : heading ? 16 : 11.5;
    const lines = [];
    let line = "";
    for (const word of source.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > W - 2 * M) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
    if (y - lines.length * size * 1.5 < M || (heading && y < 180)) {
      page = pdf.addPage([W, H]);
      y = H - M;
    }
    for (const l of lines) {
      page.drawText(l, { x: M, y: y - size, size, font, color: rgb(0.1, 0.11, 0.12) });
      y -= size * 1.5;
    }
  }
  y -= 12;
});

await writeFile(new URL("how-memory-works.pdf", dir), await pdf.save());
