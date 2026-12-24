"use client";

import { FileText, Layers, ListChecks, type LucideIcon, MessageCircle, Timer } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, type ApiError } from "@/components/api";
import { useOverview } from "@/components/app-shell";
import { ColumnChart } from "@/components/column-chart";
import { formatWhen } from "@/components/time";
import { ErrorNote, PillLink, Skeleton } from "@/components/ui";
import { thisWeek, WeeklyStudy } from "@/components/weekly-study";
import type { Activity, Progress, TopicToReview } from "@/lib/types";

const icons: Record<Activity["type"], LucideIcon> = {
  upload: FileText,
  quiz: ListChecks,
  cards: Layers,
  chat: MessageCircle,
  session: Timer,
};
const panel = "rounded-[2rem] border border-line bg-surface p-7";

export default function ProgressPage() {
  const { overview, error: overviewError, refresh } = useOverview();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const load = useCallback(
    () =>
      api<Progress>("/api/progress").then(
        (data) => {
          setProgress(data);
          setError(null);
        },
        (e: ApiError) => setError(e),
      ),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const failed = error ?? (overview ? null : overviewError);
  if (failed) return <ErrorNote error={failed} onRetry={() => void Promise.all([load(), refresh()])} />;
  if (!progress || !overview) return <Skeleton />;

  const sessions = overview.profile?.sessions ?? [];
  const next = overview.sets[0]?.next;
  const correct = progress.quizzes.reduce((n, q) => n + q.correct, 0);
  const total = progress.quizzes.reduce((n, q) => n + q.total, 0);
  const week = thisWeek(sessions);
  const activity = [
    ...progress.activity,
    ...sessions.map(
      (s): Activity => ({
        at: s.endedAt,
        type: "session",
        text: `Studied for ${s.minutes} min: ${s.goal}`,
        href: "/focus",
      }),
    ),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

  return (
    <div className="grid gap-6">
      <h1 className="font-display text-5xl leading-[1.15]">Your progress</h1>

      <section
        aria-labelledby="next"
        className="on-color flex flex-wrap items-center justify-between gap-5 rounded-[2rem] bg-sun p-7 text-ink"
      >
        <div>
          <h2 id="next" className="font-semibold">
            Next for you
          </h2>
          <p className="text-2xl font-bold">{next ? next.detail : "Add your first lecture notes"}</p>
        </div>
        <PillLink href={next?.href ?? "/"} tone="ink">
          {next?.label ?? "Go to Home"}
        </PillLink>
      </section>

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Quiz accuracy" value={total ? `${Math.round((correct / total) * 100)}%` : "None yet"} />
        <Stat label="Topics to review" value={String(progress.topics.length)} />
        <Stat label="Sessions completed this week" value={String(week.filter((s) => s.completed).length)} />
        <Stat label="Focus time this week" value={`${week.reduce((n, s) => n + s.minutes, 0)} min`} />
      </dl>
      {overview.profileError && <ErrorNote error={{ message: overview.profileError } as ApiError} onRetry={() => void refresh()} />}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-labelledby="accuracy" className={panel}>
          <h2 id="accuracy" className="font-display text-2xl">
            Quiz accuracy
          </h2>
          {progress.quizzes.length ? (
            <>
              <p className="mt-1 mb-7 text-muted">
                {progress.quizzes.length > 8 ? "Your last 8 quizzes" : "Each quiz you’ve taken"}, oldest first
              </p>
              <ColumnChart
                title="Accuracy by quiz"
                max={100}
                unit="%"
                columns={progress.quizzes.slice(-8).map((q) => {
                  const value = Math.round((q.correct / q.total) * 100);
                  return {
                    key: q.id,
                    label: new Date(q.at).toLocaleDateString("en", { month: "short", day: "numeric" }),
                    name: `${q.setTitle}, ${formatWhen(q.at)}`,
                    value,
                    display: `${value}% (${q.correct} of ${q.total})`,
                  };
                })}
              />
            </>
          ) : (
            <p className="mt-2 text-muted">Take a quiz to see your accuracy here.</p>
          )}
        </section>

        <section aria-labelledby="time" className={panel}>
          <h2 id="time" className="font-display text-2xl">
            Study time
          </h2>
          {week.length ? (
            <>
              <p className="mt-1 mb-7 text-muted">Minutes in study sessions, last 7 days</p>
              <WeeklyStudy sessions={sessions} />
            </>
          ) : (
            <p className="mt-2 text-muted">
              No sessions in the last 7 days.{" "}
              <Link href="/focus" className="rounded font-semibold text-accent underline underline-offset-4">
                Start one
              </Link>
            </p>
          )}
        </section>

        <section aria-labelledby="topics" className={panel}>
          <h2 id="topics" className="font-display text-2xl">
            Topics to review
          </h2>
          {progress.topics.length ? (
            <ul className="divide-y divide-line">
              {progress.topics.slice(0, 8).map((t) => (
                <TopicRow key={`${t.setId}-${t.topicId}`} topic={t} />
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-muted">Nothing to review right now. Topics you miss in quizzes or flashcards show up here.</p>
          )}
        </section>

        <section aria-labelledby="activity" className={panel}>
          <h2 id="activity" className="font-display text-2xl">
            Recent activity
          </h2>
          {activity.length ? (
            <ul className="mt-2 divide-y divide-line">
              {activity.map((a) => {
                const Icon = icons[a.type];
                return (
                  <li key={`${a.type}-${a.at}`}>
                    <Link href={a.href} className="flex items-start gap-3 rounded-xl py-3 hover:underline">
                      <Icon size={20} className="mt-1 shrink-0 text-accent" aria-hidden />
                      <span className="min-w-0 flex-1 break-words">{a.text}</span>
                      <time dateTime={a.at} className="shrink-0 text-sm leading-7 text-muted">
                        {new Date(a.at).toLocaleDateString("en", { month: "short", day: "numeric" })}
                      </time>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-muted">Your lessons, quizzes and sessions show up here.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse justify-end rounded-3xl border border-line bg-surface p-5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-display text-3xl leading-snug">{value}</dd>
    </div>
  );
}

function TopicRow({ topic: t }: { topic: TopicToReview }) {
  const why = [
    t.mastery !== null && `${t.mastery}% mastery`,
    t.cardsToReview > 0 && `${t.cardsToReview} ${t.cardsToReview === 1 ? "flashcard" : "flashcards"} to review`,
  ].filter(Boolean);
  const link = "rounded font-semibold text-accent underline underline-offset-4";
  return (
    <li className="py-4 last:pb-0">
      <p className="font-semibold">{t.name}</p>
      <p className="text-muted">
        {t.setTitle} · {why.join(" · ")}
      </p>
      <p className="mt-1 flex flex-wrap gap-x-5">
        <Link href={`/study/${t.setId}#${t.topicId}`} className={link}>
          Review<span className="sr-only"> {t.name}</span>
        </Link>
        {t.cardsToReview > 0 && (
          <Link href={`/study/${t.setId}/flashcards?topic=${t.topicId}`} className={link}>
            Flashcards<span className="sr-only"> on {t.name}</span>
          </Link>
        )}
        <Link href={`/reminders?set=${t.setId}&topic=${t.topicId}`} className={link}>
          Remind me<span className="sr-only"> about {t.name}</span>
        </Link>
      </p>
    </li>
  );
}
