import { handle, learnerId } from "@/lib/http";
import { toPublic } from "@/lib/learning";
import { forgetSet } from "@/lib/profile";
import { getStore, requireSet } from "@/lib/store";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  return handle(async () => toPublic(await requireSet(await learnerId(), (await params).id)));
}

export async function DELETE(_request: Request, { params }: Context) {
  return handle(async () => {
    const learner = await learnerId();
    const { id } = await params;
    await getStore().remove(learner, id);
    // The lesson is already gone, so a leftover reminder shouldn't report the delete as failed.
    await forgetSet(learner, id).catch((error) => console.error("Reminder cleanup failed:", error));
    return { ok: true };
  });
}
