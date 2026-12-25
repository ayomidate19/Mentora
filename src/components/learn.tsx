"use client";

import { Check, Minus, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LESSONS, score } from "@/lib/lessons";
import { defang } from "@/lib/links";
import { deleteScores, saveRound, savingIsOn, useScores } from "@/lib/progress";
import { SIGNS } from "@/lib/signs";
import { Button, styles } from "./ui";

const TOTAL = LESSONS.reduce((sum, lesson) => sum + lesson.lines.length, 0);

export function Learn() {
  const [index, setIndex] = useState(0);
  const [marked, setMarked] = useState<ReadonlySet<number>>(new Set());
  const [checked, setChecked] = useState(false);
  const [scores, setScores] = useState<number[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Take keyboard and screen reader users along, but not on first load.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [index, checked]);

  const lesson = LESSONS[index];
  const right = scores.reduce((a, b) => a + b, 0);

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    moved.current = true;
    setScores([...scores, score(lesson, marked)]);
    setChecked(true);
  };
  const next = () => {
    if (index + 1 === LESSONS.length && savingIsOn()) saveRound({ at: Date.now(), right, total: TOTAL });
    setIndex(index + 1);
    setMarked(new Set());
    setChecked(false);
    window.scrollTo({ top: 0 });
  };
  const restart = () => {
    setIndex(0);
    setMarked(new Set());
    setChecked(false);
    setScores([]);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <h1 className="text-2xl font-semibold sm:text-3xl">Practice spotting warning signs</h1>
      <p className="mt-2 max-w-prose text-muted">
        Six made-up messages, some honest and some not. Nothing here is a check of a real message. For that,
        go to{" "}
        <Link href="/" className={styles.link}>
          Check
        </Link>
        .
      </p>

      {lesson ? (
        <form onSubmit={check} className={`${styles.card} mt-6`}>
          <p className="text-sm text-muted">
            Practice message {index + 1} of {LESSONS.length}
          </p>
          <h2 ref={heading} tabIndex={-1} className="mt-1 text-lg font-semibold outline-none">
            {checked ? `You judged ${scores[index]} of ${lesson.lines.length} lines correctly` : lesson.situation}
          </h2>
          <fieldset className="mt-4 min-w-0">
            <legend className="mb-3">
              {checked ? "Here’s what each line tells you." : "Mark every line that’s a warning sign. If you see none, leave them all unmarked."}
            </legend>
            <div className="rounded-lg border border-line">
              <p className="border-b border-line bg-canvas px-4 py-2 text-sm text-muted">
                {lesson.channel} from {lesson.from}
              </p>
              <ul className="divide-y divide-line">
                {lesson.lines.map((line, i) => {
                  const on = marked.has(i);
                  const correct = on === Boolean(line.sign);
                  return (
                    <li key={line.text}>
                      <label className={`flex items-start gap-3 px-4 py-3 ${checked ? "" : "cursor-pointer hover:bg-canvas"}`}>
                        {checked ? (
                          correct ? (
                            on ? <Check size={20} aria-hidden className="mt-0.5 shrink-0 text-accent" /> : <Minus size={20} aria-hidden className="mt-0.5 shrink-0 text-muted" />
                          ) : (
                            <X size={20} aria-hidden className="mt-0.5 shrink-0 text-high" />
                          )
                        ) : (
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => {
                              const copy = new Set(marked);
                              if (!copy.delete(i)) copy.add(i);
                              setMarked(copy);
                            }}
                            className="mt-1 size-4.5 shrink-0 accent-(--accent)"
                          />
                        )}
                        <span className="min-w-0">
                          <span className={`break-words ${checked && line.sign ? "rounded-sm bg-mark box-decoration-clone px-1" : ""}`}>{defang(line.text)}</span>
                          {checked && (
                            <span className="mt-1 block text-sm">
                              <strong className="font-semibold">
                                {line.sign ? (on ? "You found it. " : "You missed this. ") : on ? "Not a sign. " : ""}
                                {line.sign && `${SIGNS[line.sign].name}. `}
                              </strong>
                              <span className="text-muted">{line.why}</span>
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          </fieldset>
          {checked ? (
            <>
              <p className="mt-4">
                <strong className="font-semibold">A safer habit:</strong> {lesson.takeaway}
              </p>
              <Button className="mt-5" onClick={next}>
                {index + 1 === LESSONS.length ? "See your score" : "Next message"}
              </Button>
            </>
          ) : (
            <Button type="submit" className="mt-5">
              {marked.size ? "Check my answer" : "I see no warning signs"}
            </Button>
          )}
        </form>
      ) : (
        <Finish right={right} scores={scores} heading={heading} onRestart={restart} />
      )}
    </>
  );
}

function Finish({ right, scores, heading, onRestart }: { right: number; scores: number[]; heading: React.Ref<HTMLHeadingElement>; onRestart: () => void }) {
  const saved = useScores();
  const [failed, setFailed] = useState(false);
  const earlier = saved?.slice(0, -1) ?? [];
  return (
    <section className={`${styles.card} mt-6`}>
      <h2 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">
        You scored {right} of {TOTAL}
      </h2>
      <p className="mt-1 text-muted">One point for each line you judged correctly, whether you marked it or rightly left it alone.</p>
      <table className="mt-4 w-full max-w-md text-left">
        <thead className="text-sm text-muted">
          <tr>
            <th className="py-1 font-normal">Message</th>
            <th className="py-1 text-right font-normal">Points</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-y border-line">
          {LESSONS.map((l, i) => (
            <tr key={l.id}>
              <td className="py-2">{l.from.replace(/ <.*/, "")}</td>
              <td className="py-2 text-right tabular-nums">
                {scores[i]} of {l.lines.length}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Button className="mt-5" onClick={onRestart}>
        Try again
      </Button>

      <div className="mt-6 border-t border-line pt-4">
        {saved === null ? (
          <>
            <Button kind="secondary" onClick={() => setFailed(!saveRound({ at: Date.now(), right, total: TOTAL }))}>
              Save my scores in this browser
            </Button>
            <p className="mt-2 text-sm text-muted">
              {failed ? "Your browser is blocking storage, so the score couldn’t be saved." : "Optional. Only the date and score are kept, on this device. Messages and links are never saved."}
            </p>
          </>
        ) : (
          <>
            <p>
              {earlier.length
                ? `Score saved. Your best before this was ${Math.max(...earlier.map((r) => r.right))} of ${TOTAL}.`
                : "Score saved in this browser. Your next one will be saved too."}
            </p>
            <Button kind="link" className="mt-2 min-h-11" onClick={() => deleteScores()}>
              Delete my scores and stop saving
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
