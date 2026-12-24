"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { type ApiError, useAction } from "@/components/api";
import { useOverview } from "@/components/app-shell";
import { formatWhen, morningIn, reviewHref, tomorrowMorning, useNow } from "@/components/time";
import { ErrorNote, PillButton, PillLink, Skeleton } from "@/components/ui";
import type { Reminder, SetSummary } from "@/lib/types";

const CHOICES = [
  { id: "hour", label: "In 1 hour", date: () => new Date(Date.now() + 3_600_000) },
  { id: "tomorrow", label: "Tomorrow", date: () => morningIn(1) },
  { id: "three", label: "In 3 days", date: () => morningIn(3) },
  { id: "week", label: "In a week", date: () => morningIn(7) },
  { id: "custom", label: "Pick a time", date: null },
];

export default function RemindersPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Reminders />
    </Suspense>
  );
}

function Reminders() {
  const { overview, error, refresh } = useOverview();
  const now = useNow(15_000);
  if (!overview) return error ? <ErrorNote error={error} onRetry={() => void refresh()} /> : <Skeleton />;
  const { profile, profileError, sets } = overview;
  const heading = (
    <div>
      <h1 className="font-display text-5xl leading-[1.15]">Reminders</h1>
      <p className="mt-2 text-muted">Reminders show up inside Mentora when it’s open. They don’t send emails or phone alerts.</p>
    </div>
  );
  if (!profile) {
    return (
      <div className="grid gap-6">
        {heading}
        <ErrorNote error={{ message: profileError } as ApiError} onRetry={() => void refresh()} />
      </div>
    );
  }

  const due = profile.reminders.filter((r) => Date.parse(r.dueAt) <= now);
  const upcoming = profile.reminders.filter((r) => Date.parse(r.dueAt) > now);
  return (
    <div className="mx-auto grid max-w-3xl gap-7">
      {heading}
      {due.length > 0 && <List title="Due now" reminders={due} due />}
      {sets.length ? (
        <AddReminder sets={sets} />
      ) : (
        <div className="grid justify-items-start gap-4 rounded-[2rem] border border-line bg-surface p-7">
          <p>Add lecture notes first. Then you can set a reminder for any topic in them.</p>
          <PillLink href="/">Go to Home</PillLink>
        </div>
      )}
      {upcoming.length > 0 ? (
        <List title="Coming up" reminders={upcoming} />
      ) : (
        sets.length > 0 && <p className="text-muted">You have no upcoming reminders.</p>
      )}
    </div>
  );
}

function AddReminder({ sets }: { sets: SetSummary[] }) {
  const { act } = useOverview();
  const params = useSearchParams();
  const { pending, error, run } = useAction();
  const options = sets.flatMap((s) => s.topics.map((t) => ({ value: `${s.id}|${t.id}`, name: t.name, set: s })));
  const wanted = `${params.get("set")}|${params.get("topic")}`;
  const weak = options.find((o) => o.set.weakTopics.includes(o.name));
  const [topic, setTopic] = useState((options.find((o) => o.value === wanted) ?? weak ?? options[0])?.value ?? "");
  const [choice, setChoice] = useState("tomorrow");
  const [custom, setCustom] = useState("");
  const [saved, setSaved] = useState("");

  const submit = () =>
    void run(async () => {
      setSaved("");
      const picked = CHOICES.find((c) => c.id === choice)!;
      const dueAt = (picked.date?.() ?? new Date(custom)).toISOString();
      const [setId, topicId] = topic.split("|");
      await act({ type: "reminder-add", setId, topicId, dueAt });
      setSaved(`Reminder set for ${formatWhen(dueAt)}.`);
    });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="grid gap-5 rounded-[2rem] border border-line bg-surface p-7"
    >
      <h2 className="font-display text-2xl">Add a reminder</h2>
      <label className="font-semibold">
        Topic
        <select
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="mt-1.5 min-h-12 w-full rounded-2xl border-2 border-line bg-surface px-4 font-normal"
        >
          {sets.map((s) => (
            <optgroup key={s.id} label={s.title}>
              {s.topics.map((t) => (
                <option key={t.id} value={`${s.id}|${t.id}`}>
                  {t.name}
                  {s.weakTopics.includes(t.name) ? " (needs review)" : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <fieldset>
        <legend className="mb-2 font-semibold">When?</legend>
        <div className="flex flex-wrap gap-2.5">
          {CHOICES.map((c) => (
            <label
              key={c.id}
              className={`inline-flex min-h-11 items-center rounded-full border-2 px-5 font-medium has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent ${
                choice === c.id ? "border-accent bg-accent-soft" : "border-line hover:border-muted"
              }`}
            >
              <input type="radio" name="when" checked={choice === c.id} onChange={() => setChoice(c.id)} className="sr-only" />
              {c.label}
            </label>
          ))}
        </div>
        {["tomorrow", "three", "week"].includes(choice) && <p className="mt-2 text-muted">At 9:00 in the morning.</p>}
        {choice === "custom" && (
          <label className="mt-4 block font-semibold">
            Date and time
            <input
              type="datetime-local"
              required
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              className="mt-1.5 block min-h-12 max-w-full rounded-2xl border-2 border-line bg-surface px-4 font-normal"
            />
          </label>
        )}
      </fieldset>
      {error && <ErrorNote error={error} />}
      <div className="flex flex-wrap items-center gap-4">
        <PillButton type="submit" disabled={pending}>
          Set reminder
        </PillButton>
        <p role="status">{saved}</p>
      </div>
    </form>
  );
}

function List({ title, reminders, due = false }: { title: string; reminders: Reminder[]; due?: boolean }) {
  const { act } = useOverview();
  const { pending, error, run } = useAction();
  const button = `min-h-11 rounded-full border-2 px-4 font-semibold disabled:opacity-50 ${
    due ? "border-ink hover:bg-ink hover:text-cream" : "border-line hover:border-text"
  }`;
  return (
    <section aria-label={title}>
      <h2 className="mb-3 font-display text-2xl">{title}</h2>
      {error && <ErrorNote error={error} />}
      <ul className="grid gap-3">
        {reminders.map((r) => (
          <li
            key={r.id}
            className={`flex flex-wrap items-center gap-3 rounded-3xl p-5 ${due ? "on-color bg-sun text-ink" : "border border-line bg-surface"}`}
          >
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-lg font-semibold">{r.topicName}</p>
              <p className={due ? "" : "text-muted"}>
                {r.setTitle} · {formatWhen(r.dueAt)}
              </p>
            </div>
            <Link href={reviewHref(r)} className={`${button} inline-flex items-center`}>
              Review<span className="sr-only"> {r.topicName}</span>
            </Link>
            {due && (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  void run(
                    async () =>
                      void (await act({ type: "reminder-move", id: r.id, dueAt: tomorrowMorning().toISOString() })),
                  )
                }
                className={button}
              >
                Tomorrow
              </button>
            )}
            <button
              type="button"
              disabled={pending}
              onClick={() => void run(async () => void (await act({ type: "reminder-remove", id: r.id })))}
              className={button}
            >
              {due ? "Done" : "Remove"}
              <span className="sr-only">: {r.topicName}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
