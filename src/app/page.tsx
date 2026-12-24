"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { api, useAction } from "@/components/api";
import { useOverview } from "@/components/app-shell";
import { StudyingArt } from "@/components/art";
import { ErrorNote, PillLink, Skeleton } from "@/components/ui";
import { UploadCard } from "@/components/upload-card";
import type { SetSummary, StudySession } from "@/lib/types";

export default function Dashboard() {
  const { overview, error, refresh } = useOverview();
  if (error && !overview) return <ErrorNote error={error} onRetry={() => void refresh()} />;
  if (!overview) return <Skeleton />;

  const [current, ...others] = overview.sets;
  if (!current) return <Welcome />;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-3xl font-bold">Welcome back</h1>
        <p className="text-muted">Ready to keep learning?</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Focus set={current} />
        <Week sets={overview.sets} sessions={overview.profile?.sessions ?? []} />
      </div>
      <UploadCard />
      <section aria-labelledby="lessons">
        <h2 id="lessons" className="mb-4 font-display text-3xl">
          Your lessons
        </h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {[current, ...others].map((set) => (
            <LessonCard key={set.id} set={set} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function Welcome() {
  return (
    <div className="grid gap-6">
      <section className="on-color relative overflow-hidden rounded-[2rem] bg-sun text-ink md:grid md:grid-cols-2 md:items-end">
        <div className="p-7 pb-2 sm:p-10 md:pb-10">
          <h1 className="font-display text-5xl leading-[1.1] uppercase sm:text-6xl">Study what you’re missing</h1>
          <p className="mt-4 max-w-md text-xl">
            Add your lecture notes. Mentora explains them simply, quizzes you, and builds a revision plan from the
            questions you miss.
          </p>
        </div>
        <StudyingArt className="ml-auto block w-full max-w-md" />
      </section>
      <UploadCard />
    </div>
  );
}

function Focus({ set }: { set: SetSummary }) {
  return (
    <section
      aria-labelledby="focus"
      className="on-color relative overflow-hidden rounded-[2rem] bg-sun text-ink sm:grid sm:grid-cols-[1fr_1.1fr] sm:items-end"
    >
      <div className="p-7 sm:pr-0">
        <h2 id="focus" className="font-display text-5xl leading-[1.1] uppercase">
          Today’s focus
        </h2>
        <p className="mt-4 text-lg font-semibold">{set.title}</p>
        <p>{set.next.detail}</p>
        <div className="mt-5 max-w-56">
          <p id="focus-progress">
            <strong>{set.progress}%</strong> of plan complete
          </p>
          <div
            role="progressbar"
            aria-labelledby="focus-progress"
            aria-valuenow={set.progress}
            className="mt-1.5 h-2 overflow-hidden rounded-full border-2 border-ink bg-cream"
          >
            <div className="h-full bg-ink" style={{ width: `${set.progress}%` }} />
          </div>
        </div>
        <PillLink href={set.next.href} tone="ink" className="mt-6">
          {set.next.label}
        </PillLink>
      </div>
      <StudyingArt className="ml-auto block w-full max-w-sm" />
    </section>
  );
}

const dayKey = (date: Date) => date.toDateString();

function Week({ sets, sessions }: { sets: SetSummary[]; sessions: StudySession[] }) {
  const active = new Set(
    [...sets.flatMap((s) => s.activity), ...sessions.map((s) => s.endedAt)].map((a) => dayKey(new Date(a))),
  );
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - 6 + i);
    return date;
  });
  const count = days.filter((d) => active.has(dayKey(d))).length;
  const weak = [...new Set(sets.flatMap((s) => s.weakTopics))];

  return (
    <section aria-labelledby="week" className="flex flex-col gap-6 rounded-[2rem] border border-line bg-surface p-7">
      <div>
        <h2 id="week" className="text-lg font-semibold">
          Your last 7 days
        </h2>
        <p className="text-muted">
          You studied on {count} {count === 1 ? "day" : "days"}.
        </p>
        <ol className="mt-4 flex justify-between" aria-hidden>
          {days.map((d) => (
            <li key={dayKey(d)} className="grid justify-items-center gap-1.5 text-sm text-muted">
              <span className={`size-8 rounded-full ${active.has(dayKey(d)) ? "bg-indigo" : "border-2 border-line"}`} />
              {d.toLocaleDateString("en", { weekday: "narrow" })}
            </li>
          ))}
        </ol>
      </div>
      <div className="border-t border-line pt-5">
        <h3 className="font-semibold">Topics to work on</h3>
        {weak.length ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {weak.slice(0, 6).map((name) => (
              <li key={name} className="rounded-full bg-coral px-3.5 py-1 font-medium text-ink">
                {name}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-muted">Topics you miss in quizzes or flashcards show up here.</p>
        )}
      </div>
      <Link href="/progress" className="mt-auto self-start rounded font-semibold text-accent underline underline-offset-4">
        See all progress
      </Link>
    </section>
  );
}

function LessonCard({ set }: { set: SetSummary }) {
  const { refresh } = useOverview();
  const { pending, error, run } = useAction();
  const dialog = useRef<HTMLDialogElement>(null);
  const [titleId] = useState(() => `delete-${set.id}`);

  return (
    <li className="on-color relative rounded-3xl bg-mint p-6 text-ink">
      <h3 className="pr-12 font-display text-2xl leading-snug">
        <Link href={`/study/${set.id}`} className="rounded-3xl after:absolute after:inset-0 after:rounded-3xl hover:underline">
          {set.title}
        </Link>
      </h3>
      <p className="truncate">
        {set.fileName} · {set.topicCount} topics
      </p>
      <p className="mt-4 font-semibold">
        {set.averageMastery === null ? "No quiz taken yet" : `${set.averageMastery}% mastery`}
        {set.mode === "sample" && (
          <span className="ml-3 rounded-full bg-sun px-3 py-1 text-sm">Sample</span>
        )}
      </p>
      <button
        type="button"
        aria-label={`Delete ${set.title}`}
        onClick={() => dialog.current?.showModal()}
        className="absolute top-4 right-4 grid size-11 place-items-center rounded-full hover:bg-ink/10"
      >
        <Trash2 size={20} aria-hidden />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl bg-surface p-7 text-text backdrop:bg-ink/60"
      >
        <h4 id={titleId} className="text-xl font-semibold">
          Delete “{set.title}”?
        </h4>
        <p className="mt-2 text-muted">This removes the lesson with its quizzes, flashcards, chat, plan and reminders. You can’t undo it.</p>
        {error && <p role="alert" className="mt-3 text-danger">{error.message}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="min-h-11 rounded-full border-2 border-line px-5 font-semibold"
          >
            Keep it
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              void run(async () => {
                await api(`/api/sets/${set.id}`, { method: "DELETE" });
                dialog.current?.close();
                await refresh();
              })
            }
            className="min-h-11 rounded-full bg-coral px-5 font-semibold text-ink disabled:opacity-50"
          >
            {pending ? "Deleting" : "Delete lesson"}
          </button>
        </div>
      </dialog>
    </li>
  );
}
