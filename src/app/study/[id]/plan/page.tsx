"use client";

import { BookOpen, Brain, Layers, ListChecks } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { sendJson, useAction } from "@/components/api";
import { useStudy } from "@/components/study";
import { Bar, ErrorNote } from "@/components/ui";
import { cardsToReview, WEAK_BELOW } from "@/lib/learning";
import type { PlanStep, PublicStudySet } from "@/lib/types";

const icons = { read: BookOpen, practice: ListChecks, recall: Brain, cards: Layers };

function dayLabel(updatedAt: string, offset: number) {
  const date = new Date(updatedAt);
  date.setDate(date.getDate() + offset);
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const away = Math.round((midnight(date) - midnight(new Date())) / 86_400_000);
  if (away === 0) return "Today";
  if (away === 1) return "Tomorrow";
  return date.toLocaleDateString("en", { weekday: "long", month: "short", day: "numeric" });
}

function stepLink(set: PublicStudySet, step: PlanStep) {
  const base = `/study/${set.id}`;
  if (step.kind === "practice") return { href: `${base}/quiz`, label: "Open quiz" };
  if (step.kind === "cards") return { href: `${base}/flashcards?topic=${step.topicId}`, label: "Open flashcards" };
  if (step.kind === "recall") return null;
  const followUp = set.followUps.findLast((f) => f.topicId === step.topicId);
  return followUp
    ? { href: `${base}/follow-up/${followUp.id}`, label: "Open follow-up" }
    : { href: step.topicId ? `${base}#${step.topicId}` : base, label: "Open lesson" };
}

export default function PlanPage() {
  const { set, update } = useStudy();
  const { pending, error, run } = useAction();
  const [target, setTarget] = useState<string | null>(null);
  const { plan, lesson, mastery } = set;
  const days = [...new Set(plan.steps.map((s) => s.dayOffset))].sort((a, b) => a - b);
  const done = plan.steps.filter((s) => s.done).length;
  const tested = Object.keys(mastery).length > 0;
  const rated = set.flashcards.some((c) => c.rating);

  const toggle = (step: PlanStep) => {
    setTarget(step.id);
    void run(
      async () =>
        void (await update("progress", sendJson("PATCH", { type: "step", stepId: step.id, done: !step.done }))),
    );
  };

  return (
    <div className="grid gap-6">
      <section className="rounded-[2rem] bg-sun p-7 text-ink sm:p-10">
        <p className="font-semibold">Revision plan for {lesson.title.toLowerCase()}</p>
        <h1 className="mt-1 max-w-3xl font-display text-5xl leading-[1.15]">{plan.headline}</h1>
        <p className="mt-3 max-w-2xl text-lg">{plan.changeNote}</p>
        <p className="mt-4 font-semibold">
          {done} of {plan.steps.length} steps done
        </p>
      </section>

      {error && <ErrorNote error={error} />}

      <div className="grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]">
        <section aria-label="Steps" className="grid gap-7">
          {days.map((offset) => (
            <div key={offset}>
              <h2 className="mb-3 font-display text-2xl">{dayLabel(plan.updatedAt, offset)}</h2>
              <ul className="grid gap-3">
                {plan.steps
                  .filter((s) => s.dayOffset === offset)
                  .map((step) => {
                    const Icon = icons[step.kind];
                    const link = stepLink(set, step);
                    const checked = pending && target === step.id ? !step.done : step.done;
                    return (
                      <li key={step.id} className="flex items-start gap-4 rounded-3xl border border-line bg-surface p-5">
                        <input
                          type="checkbox"
                          id={step.id}
                          checked={checked}
                          disabled={pending}
                          onChange={() => toggle(step)}
                          className="mt-1 size-6 shrink-0 accent-accent"
                        />
                        <div className="min-w-0 flex-1">
                          <label
                            htmlFor={step.id}
                            className={`text-lg font-semibold ${checked ? "text-muted line-through" : ""}`}
                          >
                            {step.title}
                          </label>
                          <p className="text-muted">{step.detail}</p>
                          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                            <span className="inline-flex items-center gap-1.5 text-muted">
                              <Icon size={17} aria-hidden />
                              {step.minutes} min
                            </span>
                            {link && (
                              <Link href={link.href} className="rounded font-semibold text-accent underline underline-offset-4">
                                {link.label}
                              </Link>
                            )}
                          </p>
                        </div>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </section>

        <aside className="grid gap-6">
          <section aria-labelledby="mastery" className="rounded-[2rem] border border-line bg-surface p-7">
            <h2 id="mastery" className="font-display text-2xl">
              Topic mastery
            </h2>
            {tested || rated ? (
              <ul className="mt-4 grid gap-4">
                {lesson.topics.map((t) => {
                  const score = mastery[t.id];
                  const cards = cardsToReview(set, t.id).length;
                  const weak = cards > 0 || (score !== undefined && score < WEAK_BELOW);
                  return (
                    <li key={t.id}>
                      <p className="mb-1.5 flex justify-between gap-4">
                        <span className="font-medium">{t.name}</span>
                        <span className="tabular-nums">
                          {score === undefined ? "Not tested" : score < WEAK_BELOW ? `Weak, ${score}%` : `${score}%`}
                        </span>
                      </p>
                      <Bar value={score ?? 0} color={weak ? "bg-coral" : "bg-leaf"} label={`${t.name} mastery`} />
                      {weak && (
                        <p className="mt-1 flex flex-wrap justify-between gap-x-4 text-muted">
                          <span>{cards > 0 && `${cards} ${cards === 1 ? "card" : "cards"} to review`}</span>
                          <Link
                            href={`/reminders?set=${set.id}&topic=${t.id}`}
                            className="rounded font-semibold text-accent underline underline-offset-4"
                          >
                            Remind me<span className="sr-only"> about {t.name}</span>
                          </Link>
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-2 text-muted">Take the first quiz or review some flashcards to see how well you know each topic.</p>
            )}
          </section>
          {set.followUps.length > 0 && (
            <section aria-labelledby="follow-ups" className="rounded-[2rem] border border-line bg-surface p-7">
              <h2 id="follow-ups" className="font-display text-2xl">
                Follow-up lessons
              </h2>
              <ul className="mt-3 grid gap-1">
                {set.followUps.toReversed().map((f) => (
                  <li key={f.id}>
                    <Link href={`/study/${set.id}/follow-up/${f.id}`} className="block rounded-xl py-2 font-medium text-accent hover:underline">
                      {f.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
