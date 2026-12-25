import { z } from "zod";
import { explain } from "@/lib/ai";
import { AppError } from "@/lib/errors";
import { cleanMessage, MAX_CHARS, MIN_CHARS } from "@/lib/rules";

export const maxDuration = 60;

const MAX_BODY_BYTES = 100_000;
const Body = z.object({ text: z.string() });

const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** The optional AI explanation. The message is held in memory for this request only, and never saved or logged. */
export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) throw new AppError("That message is too long.", 413);
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new AppError("That message couldn’t be read. Reload the page and try again.");
    const length = cleanMessage(body.data.text).length;
    if (length < MIN_CHARS) throw new AppError("That message is too short.", 422);
    if (length > MAX_CHARS) throw new AppError("That message is too long.", 413);
    return reply(await explain(body.data.text));
  } catch (error) {
    if (error instanceof AppError) return reply({ error: error.message, code: error.code }, error.status);
    console.error("Explain failed:", error instanceof Error ? error.constructor.name : "unknown");
    return reply({ error: "Something went wrong on our side. Try again.", code: "internal" }, 500);
  }
}
