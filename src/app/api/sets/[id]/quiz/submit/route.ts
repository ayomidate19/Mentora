import { z } from "zod";
import { AppError } from "@/lib/errors";
import { handle, learnerId } from "@/lib/http";
import { toPublic } from "@/lib/learning";
import { submitQuiz } from "@/lib/service";

const Body = z.object({ quizId: z.string(), answers: z.record(z.string(), z.number().int()) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new AppError("Those answers couldn't be read. Reload and try again.");
    const { quizId, answers } = body.data;
    return toPublic(await submitQuiz(await learnerId(), (await params).id, quizId, answers));
  });
}
