"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PublicQuiz } from "@/lib/types";
import { sendJson, useAction } from "./api";
import { useStudy } from "./study";
import { ErrorNote, PillButton } from "./ui";

function savedAnswers(quiz: PublicQuiz): Record<string, number> {
  try {
    const saved = JSON.parse(localStorage.getItem(`mentora-quiz-${quiz.id}`) ?? "{}");
    return Object.fromEntries(quiz.questions.filter((q) => q.id in saved).map((q) => [q.id, saved[q.id]]));
  } catch {
    return {};
  }
}

export function QuizTaker({ quiz }: { quiz: PublicQuiz }) {
  const { set, update } = useStudy();
  const { pending, error, run } = useAction();
  const total = quiz.questions.length;
  // This component only mounts after the study set has loaded, so localStorage is available.
  const [answers, setAnswers] = useState(() => savedAnswers(quiz));
  const [index, setIndex] = useState(() => {
    const firstOpen = quiz.questions.findIndex((q) => answers[q.id] === undefined);
    return firstOpen === -1 ? total - 1 : firstOpen;
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Move keyboard and screen reader users to the new question, but not on first load.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [index]);

  const question = quiz.questions[index];
  const topic = set.lesson.topics.find((t) => t.id === question.topicId);
  const picked = answers[question.id];
  const last = index === total - 1;

  const pick = (option: number) => {
    const next = { ...answers, [question.id]: option };
    setAnswers(next);
    try {
      localStorage.setItem(`mentora-quiz-${quiz.id}`, JSON.stringify(next));
    } catch {
      // Answers still work for this visit.
    }
  };
  const go = (to: number) => {
    moved.current = true;
    setIndex(to);
  };
  const submit = () =>
    run(async () => {
      await update("quiz/submit", sendJson("POST", { quizId: quiz.id, answers }));
      try {
        localStorage.removeItem(`mentora-quiz-${quiz.id}`);
      } catch {}
      window.scrollTo({ top: 0 });
    });

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-lg font-semibold">
        {quiz.kind === "baseline" ? "First quiz" : "Practice quiz"}: {set.lesson.title}
      </h1>
      <div className="mt-3 flex gap-1.5" aria-hidden>
        {quiz.questions.map((q, i) => (
          <span
            key={q.id}
            className={`h-2 flex-1 rounded-full ${i === index ? "bg-accent" : answers[q.id] !== undefined ? "bg-indigo/50" : "bg-bar"}`}
          />
        ))}
      </div>
      <p className="mt-3 text-muted">
        Question {index + 1} of {total}
        {topic && ` · ${topic.name}`}
      </p>

      <h2
        ref={heading}
        id="question"
        tabIndex={-1}
        className="mt-4 text-2xl leading-snug font-semibold outline-none sm:text-3xl"
      >
        {question.prompt}
      </h2>
      <div role="radiogroup" aria-labelledby="question" className="mt-6 grid gap-3">
        {question.options.map((option, i) => (
          <label
            key={`${question.id}-${i}`}
            className={`flex items-center gap-4 rounded-3xl border-2 p-4 pl-5 text-lg has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent ${
              picked === i ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-muted"
            }`}
          >
            <input
              type="radio"
              name={question.id}
              checked={picked === i}
              onChange={() => pick(i)}
              className="size-5 shrink-0 accent-accent outline-none"
            />
            {option.text}
          </label>
        ))}
      </div>

      {error && (
        <div className="mt-6">
          <ErrorNote error={error} onRetry={() => void submit()} />
        </div>
      )}
      <div className="mt-8 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => go(index - 1)}
          disabled={index === 0 || pending}
          className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-line px-5 font-semibold disabled:invisible"
        >
          <ArrowLeft size={20} aria-hidden />
          Back
        </button>
        <PillButton
          onClick={() => (last ? void submit() : go(index + 1))}
          disabled={picked === undefined || pending}
        >
          {last ? (pending ? "Checking" : "See results") : "Next"}
        </PillButton>
      </div>
    </div>
  );
}
