import { z } from "zod";
import { AppError } from "@/lib/errors";
import { handle, learnerId } from "@/lib/http";
import { updateProfile } from "@/lib/profile";

const Body = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("session-start"),
    goal: z.string().max(140),
    minutes: z.number().int(),
    setId: z.string().nullable(),
  }),
  z.object({ type: z.enum(["session-pause", "session-resume", "session-end", "session-discard"]) }),
  z.object({ type: z.literal("reminder-add"), setId: z.string(), topicId: z.string(), dueAt: z.string() }),
  z.object({ type: z.literal("reminder-move"), id: z.string(), dueAt: z.string() }),
  z.object({ type: z.literal("reminder-remove"), id: z.string() }),
]);

export async function POST(request: Request) {
  return handle(async () => {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new AppError("That change couldn't be read. Check it and try again.");
    return updateProfile(await learnerId(), body.data);
  });
}
