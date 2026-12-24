import { z } from "zod";
import { AppError } from "@/lib/errors";
import { handle, learnerId } from "@/lib/http";
import { toPublic } from "@/lib/learning";
import { addCards, rateCard } from "@/lib/service";

export const maxDuration = 300;

type Context = { params: Promise<{ id: string }> };
const Body = z.object({ cardId: z.string(), rating: z.enum(["got", "again"]) });

export async function POST(_request: Request, { params }: Context) {
  return handle(async () => toPublic(await addCards(await learnerId(), (await params).id)));
}

export async function PATCH(request: Request, { params }: Context) {
  return handle(async () => {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new AppError("That rating couldn't be read. Reload and try again.");
    const { cardId, rating } = body.data;
    return toPublic(await rateCard(await learnerId(), (await params).id, cardId, rating));
  });
}
