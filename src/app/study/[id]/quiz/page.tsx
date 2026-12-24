"use client";

import { useEffect } from "react";
import { useAction } from "@/components/api";
import { QuizResults } from "@/components/quiz-results";
import { QuizTaker } from "@/components/quiz-taker";
import { useStudy } from "@/components/study";
import { ErrorNote, Working } from "@/components/ui";

export default function QuizPage() {
  const { set, update } = useStudy();
  const { error, run } = useAction();
  const quiz = set.quizzes.at(-1);
  const missing = !quiz;

  useEffect(() => {
    if (missing) void run(async () => void (await update("quiz")));
  }, [missing, run, update]);

  if (quiz) {
    return quiz.attempt ? <QuizResults key={quiz.id} quiz={quiz} /> : <QuizTaker key={quiz.id} quiz={quiz} />;
  }
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 font-display text-5xl">Your quiz</h1>
      {error ? (
        <ErrorNote error={error} onRetry={() => void run(async () => void (await update("quiz")))} />
      ) : (
        <Working title="Writing your quiz" detail="Mentora is turning your notes into questions." />
      )}
    </div>
  );
}
