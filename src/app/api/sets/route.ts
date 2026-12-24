import { z } from "zod";
import { AppError } from "@/lib/errors";
import { checkNotes } from "@/lib/extract";
import { handle, learnerId } from "@/lib/http";
import { toPublic } from "@/lib/learning";
import { createSet } from "@/lib/service";

export const maxDuration = 300;

// Room for the longest allowed notes in any script, and well under Vercel's 4.5 MB limit.
const MAX_BODY_BYTES = 1_500_000;

const Body = z.object({
  fileName: z.string().min(1).max(300),
  text: z.string(),
  pageStarts: z.array(z.number().int().min(0)).nullable(),
});

export async function POST(request: Request) {
  return handle(async () => {
    // Turn away oversized requests before reading them into memory.
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
      throw new AppError("Those notes are too long for one lesson. Upload one lecture or chapter at a time.", 413);
    }
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new AppError("Those notes couldn't be read. Reload the page and try again.");
    const notes = checkNotes(body.data);
    return toPublic(await createSet(await learnerId(), body.data.fileName, notes));
  });
}
