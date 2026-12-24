"use client";

import { GraduationCap, UserRound } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { sendJson, useAction } from "@/components/api";
import { useStudy } from "@/components/study";
import { ErrorNote, PillButton, PillLink, Working } from "@/components/ui";

/** Laid out as an exchange: the student's answer, then the tutor's reply to it. */
export default function FollowUpPage() {
  const { followUpId } = useParams<{ followUpId: string }>();
  const { set, update } = useStudy();
  const router = useRouter();
  const { pending, error, run } = useAction();
  const followUp = set.followUps.find((f) => f.id === followUpId);
  const unread = followUp ? !followUp.read : false;

  useEffect(() => {
    if (unread) {
      update("progress", sendJson("PATCH", { type: "follow-up-read", followUpId })).catch(() => {});
    }
  }, [unread, followUpId, update]);

  if (!followUp) {
    return (
      <div className="py-16 text-center">
        <h1 className="mb-6 font-display text-4xl">That follow-up isn’t here</h1>
        <PillLink href={`/study/${set.id}/plan`}>Go to your plan</PillLink>
      </div>
    );
  }

  const topic = set.lesson.topics.find((t) => t.id === followUp.topicId);
  const quiz = set.quizzes.find((q) => q.id === followUp.quizId);
  const missed = quiz?.questions.filter(
    (q) => q.topicId === followUp.topicId && quiz.attempt?.answers[q.id] !== q.correctIndex,
  );

  return (
    <article className="mx-auto max-w-3xl">
      <p className="font-semibold text-accent">Follow-up on {topic?.name.toLowerCase()}</p>
      <h1 className="mt-1 font-display text-5xl leading-[1.15]">{followUp.title}</h1>

      <div className="mt-8 grid gap-5">
        {missed?.map((q) => (
          <div key={q.id} className="flex items-start justify-end gap-3">
            <div className="max-w-xl rounded-3xl rounded-tr-md border-2 border-accent bg-accent-soft p-5">
              <p className="text-muted">{q.prompt}</p>
              <p className="mt-2 text-lg font-semibold">
                <span className="sr-only">You answered: </span>
                {q.options[quiz!.attempt!.answers[q.id]].text}
              </p>
            </div>
            <span className="hidden size-12 shrink-0 place-items-center rounded-full bg-indigo text-ink sm:grid">
              <UserRound size={24} aria-hidden />
            </span>
          </div>
        ))}

        <div className="flex items-start gap-3">
          <span className="hidden size-12 shrink-0 place-items-center rounded-full bg-mint text-ink sm:grid">
            <GraduationCap size={24} aria-hidden />
          </span>
          <div className="grid min-w-0 flex-1 gap-4">
            <div className="grid gap-4 rounded-3xl rounded-tl-md bg-mint p-6 text-lg text-ink">
              <p className="font-semibold">{followUp.misconception}</p>
              {followUp.explanation.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <div className="rounded-3xl border border-line bg-surface p-6">
              <h2 className="font-semibold">Work through it</h2>
              <p className="mt-1 text-lg">{followUp.example}</p>
            </div>
            <div className="rounded-3xl bg-sun p-6 text-ink">
              <h2 className="font-semibold">Remember</h2>
              <p className="mt-1 text-xl font-semibold">{followUp.remember}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:pl-15">
        {error && <ErrorNote error={error} />}
        {pending ? (
          <Working title="Writing new questions" detail="They focus on the topics you need most." />
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <PillButton
              onClick={() =>
                void run(async () => {
                  await update("quiz");
                  router.push(`/study/${set.id}/quiz`);
                })
              }
            >
              Try new questions
            </PillButton>
            <Link href={`/study/${set.id}/plan`} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">
              See your plan
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
