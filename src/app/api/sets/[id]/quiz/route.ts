import { handle, learnerId } from "@/lib/http";
import { toPublic } from "@/lib/learning";
import { ensureQuiz } from "@/lib/service";

export const maxDuration = 300;

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => toPublic(await ensureQuiz(await learnerId(), (await params).id)));
}
