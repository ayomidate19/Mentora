import { aiMode } from "@/lib/ai";
import { AppError } from "@/lib/errors";
import { handle, learnerId } from "@/lib/http";
import { summarize } from "@/lib/learning";
import { currentProfile } from "@/lib/profile";
import { getStore } from "@/lib/store";
import type { Overview } from "@/lib/types";

export async function GET() {
  return handle(async (): Promise<Overview> => {
    const store = getStore();
    const id = await learnerId();
    const sets = await store.list(id);
    const base = { aiMode: aiMode(), storage: store.kind, sets: sets.map(summarize) };
    try {
      return { ...base, profile: await currentProfile(id), profileError: null };
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      return { ...base, profile: null, profileError: error.message };
    }
  });
}
