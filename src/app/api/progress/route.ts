import { handle, learnerId } from "@/lib/http";
import { setActivity, topicsToReview } from "@/lib/learning";
import { getStore } from "@/lib/store";
import type { Progress } from "@/lib/types";

export async function GET() {
  return handle(async (): Promise<Progress> => {
    const sets = await getStore().list(await learnerId());
    return {
      quizzes: sets
        .flatMap((set) =>
          set.quizzes.flatMap((q) =>
            q.attempt
              ? [
                  {
                    id: q.id,
                    setTitle: set.lesson.title,
                    at: q.attempt.submittedAt,
                    correct: q.attempt.correct,
                    total: q.attempt.total,
                  },
                ]
              : [],
          ),
        )
        .sort((a, b) => a.at.localeCompare(b.at)),
      topics: sets
        .flatMap(topicsToReview)
        .sort((a, b) => (a.mastery ?? 100) - (b.mastery ?? 100) || b.cardsToReview - a.cardsToReview),
      activity: sets
        .flatMap(setActivity)
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 20),
    };
  });
}
