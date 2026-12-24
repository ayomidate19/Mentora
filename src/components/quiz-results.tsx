"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import type { PublicQuiz } from "@/lib/types";
import { useAction } from "./api";
import { CelebratingArt, StudyingArt } from "./art";
import { useStudy } from "./study";
import { Bar, barColor, ErrorNote, PillButton, PillLink, Working } from "./ui";

function verdict(percent: number) {
  if (percent === 100) return ["Full marks", "You got every question right."];
  if (percent >= 80) return ["Strong pass", "You know most of this. A short follow-up will help with the rest."];
  if (percent >= 50) return ["Good start", "Now you know exactly which topics to work on."];
  return ["Now you know where to start", "Your follow-up lessons begin with the basics."];
}

export function QuizResults({ quiz }: { quiz: PublicQuiz }) {
  const { set, update } = useStudy();
  const adapt = useAction();
  const practice = useAction();
  const attempt = quiz.attempt!;
  const percent = Math.round((attempt.correct / attempt.total) * 100);
  const [title, message] = verdict(percent);
  const topicName = (id: string) => set.lesson.topics.find((t) => t.id === id)?.name ?? "Topic";
  const missed = quiz.questions.filter((q) => attempt.answers[q.id] !== q.correctIndex);
  const followUps = set.followUps.filter((f) => f.quizId === quiz.id);
  const ready = attempt.adaptedAt !== null;

  const { run } = adapt;
  useEffect(() => {
    if (!ready) void run(async () => void (await update("adapt")));
  }, [ready, run, update]);

  return (
    <div className="grid gap-6">
      <section className="pop relative overflow-hidden rounded-[2rem] bg-coral text-ink sm:grid sm:grid-cols-2 sm:items-end">
        <div className="p-7 sm:p-10">
          <h1 className="text-lg font-semibold">Quiz results</h1>
          <p className="font-display text-8xl leading-[1.15] sm:text-9xl">{percent}%</p>
          <p className="mt-2 text-2xl font-bold">{title}</p>
          <p className="mt-1 max-w-sm text-lg">
            {attempt.correct} of {attempt.total} correct. {message}
          </p>
        </div>
        {percent >= 80 ? (
          <CelebratingArt className="ml-auto block w-full max-w-md" />
        ) : (
          <StudyingArt className="ml-auto block w-full max-w-md" />
        )}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-labelledby="scores" className="rounded-[2rem] border border-line bg-surface p-7">
          <h2 id="scores" className="font-display text-2xl">
            Score by topic
          </h2>
          <ul className="mt-4 grid gap-4">
            {attempt.topicScores.map((s, i) => {
              const value = Math.round((s.correct / s.total) * 100);
              return (
                <li key={s.topicId} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5">
                  <span className="font-medium">{topicName(s.topicId)}</span>
                  <span className="tabular-nums">
                    {s.correct} of {s.total}
                  </span>
                  <div className="col-span-2">
                    <Bar value={value} color={barColor(i)} label={topicName(s.topicId)} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="grid gap-4">
          {!ready &&
            (adapt.error ? (
              <>
                <p>Your score is saved. The follow-up isn’t ready yet.</p>
                <ErrorNote error={adapt.error} onRetry={() => void run(async () => void (await update("adapt")))} />
              </>
            ) : (
              <Working
                title="Adapting to your answers"
                detail="Mentora is writing your follow-up and updating your plan. Your score is already saved."
              />
            ))}
          {ready && (
            <>
              {followUps.map((f) => (
                <section key={f.id} className="on-color pop rounded-[2rem] bg-mint p-7 text-ink">
                  <h2 className="font-semibold">Your follow-up on {topicName(f.topicId).toLowerCase()}</h2>
                  <p className="mt-1 mb-5 font-display text-3xl leading-snug">{f.title}</p>
                  <PillLink href={`/study/${set.id}/follow-up/${f.id}`} tone="ink">
                    Read it now
                  </PillLink>
                </section>
              ))}
              <section className="on-color pop rounded-[2rem] bg-sun p-7 text-ink">
                <h2 className="font-semibold">Your plan has been updated</h2>
                <p className="mt-1">{set.plan.changeNote}</p>
                <Link
                  href={`/study/${set.id}/plan`}
                  className="mt-4 inline-flex min-h-11 items-center rounded-full border-2 border-ink px-5 font-semibold hover:bg-ink hover:text-cream"
                >
                  See the plan
                </Link>
              </section>
            </>
          )}
        </div>
      </div>

      {missed.length > 0 && (
        <section aria-labelledby="mistakes" className="rounded-[2rem] border border-line bg-surface p-7">
          <h2 id="mistakes" className="font-display text-2xl">
            Review your mistakes
          </h2>
          <ul className="divide-y divide-line">
            {missed.map((q) => {
              const chosen = q.options[attempt.answers[q.id]];
              const correct = q.options[q.correctIndex!];
              return (
                <li key={q.id} className="py-6 last:pb-0">
                  <p className="text-lg font-semibold">{q.prompt}</p>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <Answer icon={<X size={20} aria-hidden className="text-danger" />} label="You chose" {...chosen} />
                    <Answer icon={<Check size={20} aria-hidden />} label="Correct answer" {...correct} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {ready && (
        <div className="grid gap-4">
          {practice.error && <ErrorNote error={practice.error} />}
          {practice.pending ? (
            <Working title="Writing new questions" detail="They focus on the topics you need most." />
          ) : (
            <PillButton
              className="justify-self-start"
              onClick={() =>
                void practice.run(async () => {
                  await update("quiz");
                  window.scrollTo({ top: 0 });
                })
              }
            >
              Practice with new questions
            </PillButton>
          )}
        </div>
      )}
    </div>
  );
}

function Answer({ icon, label, text, feedback }: { icon: React.ReactNode; label: string; text: string; feedback?: string }) {
  return (
    <div className="flex gap-3 rounded-2xl bg-canvas p-4">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div>
        <p className="text-sm text-muted">{label}</p>
        <p className="font-medium">{text}</p>
        <p className="mt-1 text-muted">{feedback}</p>
      </div>
    </div>
  );
}
