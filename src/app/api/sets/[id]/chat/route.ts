import { z } from "zod";
import { AppError } from "@/lib/errors";
import { handle, learnerId } from "@/lib/http";
import { toPublic } from "@/lib/learning";
import { askQuestion, clearChat } from "@/lib/service";

export const maxDuration = 300;

type Context = { params: Promise<{ id: string }> };
const Body = z.object({ text: z.string().trim().min(1).max(1000), via: z.enum(["text", "voice"]) });

export async function POST(request: Request, { params }: Context) {
  return handle(async () => {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new AppError("Write a question of up to 1,000 characters.");
    const { text, via } = body.data;
    return toPublic(await askQuestion(await learnerId(), (await params).id, text, via));
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return handle(async () => toPublic(await clearChat(await learnerId(), (await params).id)));
}
