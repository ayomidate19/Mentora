import { AppError } from "@/lib/errors";
import { extractNotes, MAX_FILE_BYTES } from "@/lib/extract";
import { handle, learnerId } from "@/lib/http";
import { toPublic } from "@/lib/learning";
import { createSet } from "@/lib/service";

export const maxDuration = 300;

export async function POST(request: Request) {
  return handle(async () => {
    // Turn away oversized uploads before reading them into memory.
    if (Number(request.headers.get("content-length") ?? 0) > MAX_FILE_BYTES + 100_000) {
      throw new AppError("That file is over 10 MB. Try a smaller export or one chapter at a time.", 413);
    }
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new AppError("Choose a PDF or TXT file to upload.");
    const notes = await extractNotes(file);
    return toPublic(await createSet(await learnerId(), file.name, notes));
  });
}
