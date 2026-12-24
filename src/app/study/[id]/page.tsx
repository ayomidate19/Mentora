"use client";

import { Quote } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { sendJson, useAction } from "@/components/api";
import { useStudy } from "@/components/study";
import { ErrorNote, PillButton } from "@/components/ui";
import { WEAK_BELOW } from "@/lib/learning";

export default function LessonPage() {
  const { set, update } = useStudy();
  const router = useRouter();
  const { pending, error, run } = useAction();
  const { lesson, mastery } = set;
  const needsFirstQuiz = set.quizzes.length === 0;

  // Write the first quiz while the student reads. If it fails, the quiz page retries and shows why.
  useEffect(() => {
    if (needsFirstQuiz) update("quiz").catch(() => {});
  }, [needsFirstQuiz, update]);

  // The lesson loads after navigation, so the browser can't scroll to #topic by itself.
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);

  const finish = () =>
    run(async () => {
      if (!set.lessonRead) await update("progress", sendJson("PATCH", { type: "lesson-read" }));
      router.push(`/study/${set.id}/quiz`);
    });

  return (
    <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
      <aside className="hidden lg:block">
        <nav aria-label="Topics in this lesson" className="sticky top-6">
          <h2 className="mb-3 font-semibold">In this lesson</h2>
          <ol className="grid gap-1">
            {lesson.topics.map((t) => (
              <li key={t.id}>
                <a href={`#${t.id}`} className="block rounded-xl px-3 py-2 text-muted hover:bg-surface hover:text-text">
                  {t.name}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </aside>

      <article className="max-w-3xl">
        <h1 className="font-display text-5xl leading-[1.15] sm:text-6xl">{lesson.title}</h1>
        <p className="mt-4 text-xl text-muted">{lesson.summary}</p>
        <p className="mt-3 text-muted">
          {set.mode === "sample" ? "Prewritten sample lesson for" : "Written by AI from"} {set.fileName}
        </p>

        {lesson.topics.map((topic) => {
          const score = mastery[topic.id];
          return (
            <section key={topic.id} id={topic.id} className="mt-12 scroll-mt-6" aria-labelledby={`${topic.id}-title`}>
              <div className="flex flex-wrap items-center gap-3">
                <h2 id={`${topic.id}-title`} className="font-display text-3xl">
                  {topic.name}
                </h2>
                {score !== undefined && (
                  <span
                    className={`rounded-full px-3 py-0.5 font-semibold text-ink ${score < WEAK_BELOW ? "bg-coral" : "bg-leaf"}`}
                  >
                    {score}% mastery
                  </span>
                )}
              </div>
              <div className="mt-3 grid gap-4 text-lg">
                {topic.explanation.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <div className="rounded-3xl bg-mint p-6 text-ink">
                  <h3 className="font-semibold">For example</h3>
                  <p className="mt-1">{topic.example}</p>
                </div>
                <div className="rounded-3xl border border-line bg-surface p-6">
                  <h3 className="font-semibold">Remember</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5 marker:text-accent">
                    {topic.keyPoints.map((k) => (
                      <li key={k}>{k}</li>
                    ))}
                  </ul>
                </div>
              </div>
              {topic.sourceQuote && (
                <figure className="mt-5 flex gap-3 text-muted">
                  <Quote size={20} className="mt-1 shrink-0 text-accent" aria-hidden />
                  <div>
                    <blockquote>{topic.sourceQuote}</blockquote>
                    <figcaption className="text-sm">From your notes</figcaption>
                  </div>
                </figure>
              )}
            </section>
          );
        })}

        <div className="mt-14 grid gap-4">
          {error && <ErrorNote error={error} />}
          <PillButton onClick={() => void finish()} disabled={pending} className="justify-self-start">
            {set.quizzes.some((q) => q.attempt) ? "Go to quizzes" : "Take the quiz"}
          </PillButton>
        </div>
      </article>
    </div>
  );
}
