import { extractText, getDocumentProxy } from "unpdf";
import { AppError } from "./errors";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MIN_CHARS = 200;
const MAX_CHARS = 200_000;

function tidy(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface Notes {
  text: string;
  pageStarts: number[] | null;
}

export async function extractNotes(file: File): Promise<Notes> {
  if (file.size === 0) throw new AppError("That file is empty. Choose another one.");
  if (file.size > MAX_FILE_BYTES) {
    throw new AppError("That file is over 10 MB. Try a smaller export or one chapter at a time.", 413);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  // Trust the content, not the extension.
  const isPdf = new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-");
  let text: string;
  let pageStarts: number[] | null = null;

  if (isPdf) {
    try {
      const pdf = await getDocumentProxy(bytes);
      try {
        const pages = (await extractText(pdf, { mergePages: false })).text.map(tidy);
        pageStarts = [];
        text = "";
        for (const page of pages) {
          pageStarts.push(text.length);
          text += `${page}\n\n`;
        }
      } finally {
        await pdf.loadingTask.destroy();
      }
    } catch (error) {
      if (error instanceof Error && error.name === "PasswordException") {
        throw new AppError("That PDF is password protected. Remove the password and upload it again.");
      }
      throw new AppError("We couldn't open that PDF. It may be damaged. Try exporting it again.");
    }
  } else if (/\.txt$/i.test(file.name)) {
    try {
      text = tidy(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch {
      throw new AppError("That text file isn't saved as UTF-8. Save it as UTF-8 and upload it again.");
    }
  } else {
    throw new AppError("Upload a PDF or TXT file.", 415);
  }

  if (text.trim().length < MIN_CHARS) {
    throw new AppError(
      isPdf
        ? "We found almost no text in that PDF. If it's a scan, run text recognition on it first."
        : "Those notes are too short to build a lesson from. Add a few paragraphs.",
      422,
    );
  }
  if (text.length > MAX_CHARS) {
    throw new AppError("Those notes are too long for one lesson. Upload one lecture or chapter at a time.", 413);
  }
  return { text, pageStarts };
}
