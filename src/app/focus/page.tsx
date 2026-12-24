"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { type ApiError, useAction } from "@/components/api";
import { useOverview } from "@/components/app-shell";
import { formatClock, formatWhen, useCountdown } from "@/components/time";
import { ErrorNote, PillButton, Skeleton } from "@/components/ui";
import { thisWeek, WeeklyStudy } from "@/components/weekly-study";
import type { PublicProfile, SetSummary } from "@/lib/types";

const LENGTHS = [
  { minutes: 15, label: "Short" },
  { minutes: 25, label: "Short" },
  { minutes: 50, label: "Long" },
  { minutes: 90, label: "Long" },
];

export default function FocusPage() {
  const { overview, error, refresh } = useOverview();
  if (!overview) return error ? <ErrorNote error={error} onRetry={() => void refresh()} /> : <Skeleton />;
  const { profile, profileError, sets } = overview;
  if (!profile) {
    return <ErrorNote error={{ message: profileError } as ApiError} onRetry={() => void refresh()} />;
  }

  const week = thisWeek(profile.sessions);
  const completed = week.filter((s) => s.completed).length;
  const minutes = week.reduce((sum, s) => sum + s.minutes, 0);

  return (
    <div className="grid gap-6">
      <h1 className="font-display text-5xl leading-[1.15]">Study session</h1>
      {profile.active ? <Running active={profile.active} /> : <Start sets={sets} />}

      <section aria-labelledby="week" className="rounded-[2rem] border border-line bg-surface p-7">
        <h2 id="week" className="font-display text-3xl">
          Your week
        </h2>
        {week.length ? (
          <>
            <p className="mt-1 mb-7 text-lg">
              {completed} completed {completed === 1 ? "session" : "sessions"} and {minutes} minutes of focus in the last 7
              days.
            </p>
            <WeeklyStudy sessions={profile.sessions} />
            <h3 className="mt-7 font-semibold">Sessions</h3>
            <ul className="divide-y divide-line">
              {week.toReversed().map((s) => (
                <li key={s.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
                  <span className="min-w-0">
                    <span className="font-medium break-words">{s.goal}</span>
                    {s.setTitle && <span className="text-muted"> · {s.setTitle}</span>}
                  </span>
                  <span className="text-muted">
                    {s.completed ? `${s.minutes} min` : `${s.minutes} of ${s.plannedMinutes} min, ended early`} ·{" "}
                    {formatWhen(s.endedAt)}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-1 text-muted">Finish a session and your study time shows up here.</p>
        )}
      </section>
    </div>
  );
}

function Start({ sets }: { sets: SetSummary[] }) {
  const { act } = useOverview();
  const { pending, error, run } = useAction();
  const [goal, setGoal] = useState(sets[0]?.next.detail ?? "");
  const [minutes, setMinutes] = useState(25);
  const [setId, setSetId] = useState(sets[0]?.id ?? "");
  const field = "mt-1.5 min-h-12 w-full rounded-2xl border-2 border-line bg-surface px-4 font-normal";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => void (await act({ type: "session-start", goal, minutes, setId: setId || null })));
      }}
      className="grid gap-6 rounded-[2rem] border border-line bg-surface p-7"
    >
      <div className="grid gap-6 md:grid-cols-2">
        <label className="font-semibold">
          What do you want to get done?
          <input
            required
            maxLength={140}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Explain encoding without my notes"
            className={field}
          />
        </label>
        {sets.length > 0 && (
          <label className="font-semibold">
            Lesson
            <select value={setId} onChange={(e) => setSetId(e.target.value)} className={field}>
              {sets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
              <option value="">No lesson</option>
            </select>
          </label>
        )}
      </div>
      <fieldset>
        <legend className="mb-2 font-semibold">How long?</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {LENGTHS.map((l) => (
            <label
              key={l.minutes}
              className={`rounded-3xl border-2 px-5 py-3 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent ${
                minutes === l.minutes ? "border-accent bg-accent-soft" : "border-line hover:border-muted"
              }`}
            >
              <input
                type="radio"
                name="length"
                checked={minutes === l.minutes}
                onChange={() => setMinutes(l.minutes)}
                className="sr-only"
              />
              <span className="block font-display text-3xl">{l.minutes} min</span>
              <span className="text-muted">{l.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {error && <ErrorNote error={error} />}
      <PillButton type="submit" disabled={pending || !goal.trim()} className="justify-self-start">
        Start session
      </PillButton>
    </form>
  );
}

function Running({ active }: { active: NonNullable<PublicProfile["active"]> }) {
  const { act } = useOverview();
  const { pending, error, run } = useAction();
  const remaining = useCountdown() ?? 0;
  const total = active.plannedMinutes * 60_000;
  const studied = Math.floor((total - remaining) / 60_000);
  const send = (type: "session-pause" | "session-resume" | "session-end" | "session-discard") =>
    void run(async () => void (await act({ type })));
  const outline = "min-h-12 rounded-full border-2 border-ink px-5 font-semibold hover:bg-ink hover:text-cream disabled:opacity-50";

  return (
    <section
      aria-label="Current session"
      className="on-color grid items-center gap-8 rounded-[2rem] bg-sun p-7 text-ink sm:p-10 md:grid-cols-[auto_1fr]"
    >
      <div className="relative mx-auto size-60">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
          <circle cx="60" cy="60" r="54" fill="none" stroke="#fbf3e4" strokeWidth="9" />
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke="#1a1c1d"
            strokeWidth="9"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${(remaining / total) * 100} 100`}
          />
        </svg>
        <p role="timer" aria-label="Time left" className="absolute inset-0 grid place-items-center font-display text-6xl tabular-nums">
          {formatClock(remaining)}
        </p>
      </div>
      <div>
        <h2 className="text-3xl leading-snug font-bold break-words">{active.goal}</h2>
        <p className="mt-1 text-lg">
          {active.plannedMinutes} minutes{active.setTitle && ` on ${active.setTitle}`}
          {!active.running && ". Paused"}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => send(active.running ? "session-pause" : "session-resume")}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 text-lg font-semibold text-cream disabled:opacity-50"
          >
            {active.running ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
            {active.running ? "Pause" : "Resume"}
          </button>
          {studied >= 1 && (
            <button type="button" disabled={pending} onClick={() => send("session-end")} className={outline}>
              End and save {studied} min
            </button>
          )}
          <button type="button" disabled={pending} onClick={() => send("session-discard")} className={outline}>
            End without saving
          </button>
        </div>
        {active.setId && (
          <Link href={`/study/${active.setId}`} className="mt-5 inline-block rounded font-semibold underline underline-offset-4">
            Open the lesson
          </Link>
        )}
        <p className="mt-4">The timer keeps going while you use the rest of Mentora, or if you close it.</p>
        {error && <p role="alert" className="mt-4 font-semibold">{error.message}</p>}
      </div>
    </section>
  );
}
