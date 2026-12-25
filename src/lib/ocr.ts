import { AppError } from "./errors";
import { joinLinks } from "./rules";

// Reads a screenshot in the browser. The image is never uploaded.

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_SIDE = 2400;

async function toCanvas(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new AppError("Your browser couldn’t open that image. Save it as a PNG or JPG and try again.");
  });
  // Small text reads better when enlarged, and huge images are slow.
  const longest = Math.max(bitmap.width, bitmap.height);
  const scale = Math.min(MAX_SIDE / longest, longest < 1200 ? 2 : 1);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

/** Says why a file can't be used, before any work starts. Null means go ahead. */
export function unsupported(file: { name: string; type: string; size: number }): string | null {
  const kind = file.name.includes(".") ? `.${file.name.split(".").at(-1)!.slice(0, 8).toLowerCase()} files` : "that kind of file";
  // SVG files are code more than pictures, so they aren't opened.
  if (!file.type.startsWith("image/") || file.type.includes("svg")) {
    return `ClueCloak can’t read ${kind}. Use a PNG, JPG, WebP, GIF or BMP screenshot, or paste the text.`;
  }
  if (!file.size) return "That image is empty. Try saving the screenshot again.";
  if (file.size > MAX_FILE_BYTES) return "That image is over 10 MB. Try a smaller screenshot.";
  return null;
}

export async function readScreenshot(file: File, onProgress: (percent: number) => void): Promise<string> {
  const problem = unsupported(file);
  if (problem) throw new AppError(problem);
  const canvas = await toCanvas(file);
  let worker;
  try {
    const { createWorker, OEM } = await import("tesseract.js");
    const base = `${location.origin}/ocr`;
    worker = await createWorker("eng", OEM.LSTM_ONLY, {
      workerPath: `${base}/worker.min.js`,
      corePath: base,
      langPath: base,
      workerBlobURL: false,
      cacheMethod: "none",
      logger: ({ status, progress }) => {
        if (status === "recognizing text") onProgress(Math.round(progress * 100));
      },
    });
    const { data } = await worker.recognize(canvas);
    const text = joinLinks(data.text.replace(/\n{3,}/g, "\n\n").trim());
    if (text.replace(/[^\p{L}]/gu, "").length < 8) {
      throw new AppError("We found almost no text in that image. Try a sharper screenshot, or paste the message instead.");
    }
    return text;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("The screenshot reader didn’t start. Check your connection, or paste the message instead.");
  } finally {
    await worker?.terminate();
  }
}
