import { z } from "zod";
import { AppError } from "@/lib/errors";
import { handle, learnerId } from "@/lib/http";
import { toPublic } from "@/lib/learning";
import { recordProgress } from "@/lib/service";

const Body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("lesson-read") }),
  z.object({ type: z.literal("follow-up-read"), followUpId: z.string() }),
  z.object({ type: z.literal("step"), stepId: z.string(), done: z.boolean() }),
]);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new AppError("That change couldn't be read. Reload and try again.");
    return toPublic(await recordProgress(await learnerId(), (await params).id, body.data));
  });
}
