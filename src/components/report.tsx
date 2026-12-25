"use client";

import { useMemo, useState } from "react";
import { defang, defangParts } from "@/lib/links";
import { SIGNS } from "@/lib/signs";
import type { Explanation, Level, Report as ReportData } from "@/lib/types";
import { Rating } from "./rating";
import { Button, ErrorNote, styles, Working } from "./ui";

const ADVICE: Record<Level, string> = {
  high: "Don’t reply, pay or open anything until you’ve checked it another way.",
  some: "It may be honest. Check it another way before you do what it asks.",
  low: "That doesn’t mean it’s safe. If something feels off, check it another way.",
};

export function Report({ report, aiOn, onReset }: { report: ReportData; aiOn: boolean; onReset: () => void }) {
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const { evidence, links, text } = report;
  const shown = useMemo(() => defangParts(text), [text]);

  return (
    <div className="grid gap-6">
      <div>
        <Button kind="secondary" onClick={onReset}>
          Check another message
        </Button>
      </div>

      <Rating
        level={report.level}
        reason={report.summary}
        advice={ADVICE[report.level]}
        footnote="Checked with fixed rules, not AI. Automated checks make mistakes, so use this as one opinion."
      />

      <section aria-labelledby="next" className={styles.card}>
        <h2 id="next" className="text-lg font-semibold">
          What to do next
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5">
          {report.steps.map((step) => (
            <li key={step} className="pl-1">
              {step}
            </li>
          ))}
        </ol>
        <details className="mt-5 border-t border-line pt-4">
          <summary className="font-medium text-accent">I’ve already clicked, paid or replied</summary>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <strong className="font-semibold">Shared a password:</strong> change it on the real site, and anywhere else you used it.
            </li>
            <li>
              <strong className="font-semibold">Shared card or bank details, or paid:</strong> call your bank now, using the number on your card.
            </li>
            <li>
              <strong className="font-semibold">Opened a file or installed an app:</strong> disconnect the device from the internet and ask someone you trust for help before you sign in to anything on it.
            </li>
            <li>
              <strong className="font-semibold">Only opened the link:</strong> close the page and don’t enter anything.
            </li>
          </ul>
        </details>
      </section>

      <section aria-labelledby="evidence" className={styles.card}>
        <h2 id="evidence" className="text-lg font-semibold">
          What we noticed
        </h2>
        {evidence.length ? (
          <>
            {aiOn && <AskAi text={text} count={evidence.length} explanation={explanation} onDone={setExplanation} />}
            <ul className="mt-2 divide-y divide-line">
              {evidence.map((item, i) => (
                <li key={i} className="py-4 last:pb-0">
                  <h3 className="font-semibold">{SIGNS[item.sign].name}</h3>
                  <ul className="mt-1.5 space-y-1.5">
                    {item.passages.map((p) => (
                      <li key={p.start}>
                        <mark className="rounded-sm bg-mark box-decoration-clone px-1 py-0.5 break-words text-text">
                          “{shown.slice(p.start, p.end).join("")}”
                        </mark>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2">{defang(item.why)}</p>
                  {explanation && (
                    <p className="mt-2 text-muted">
                      <strong className="font-semibold text-text">AI:</strong> {explanation.evidence[i]}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-2">Nothing matched. We look for pressure, requests for money or details, impersonation, unusual links, risky files and similar signs.</p>
        )}
      </section>

      {links.length > 0 && (
        <section aria-labelledby="links" className={styles.card}>
          <h2 id="links" className="text-lg font-semibold">
            {links.length === 1 ? "The link in this message" : "The links in this message"}
          </h2>
          <ul className="mt-2 divide-y divide-line">
            {links.map((link) => (
              <li key={link.start} className="py-3 last:pb-0">
                <p className="break-all text-muted">{shown.slice(link.start, link.end).join("")}</p>
                <p className="mt-1">
                  The site is <strong className="font-semibold break-all">{link.site.replaceAll(".", "[.]")}</strong>.{" "}
                  {link.problems.length ? "We explain what’s unusual about it above." : "Nothing about its structure looks unusual, but that doesn’t prove the site is safe."}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted">We didn’t open it. The brackets stop it being clicked by accident.</p>
        </section>
      )}

      <Original report={report} shown={shown} />
    </div>
  );
}

function Original({ report: { text, evidence }, shown }: { report: ReportData; shown: string[] }) {
  const passages = evidence.flatMap((e) => e.passages);
  const cuts = [...new Set([0, text.length, ...passages.flatMap((p) => [p.start, p.end])])].sort((a, b) => a - b);
  return (
    <details className={styles.card}>
      <summary className="font-semibold">Your message{evidence.length > 0 && ", with the evidence marked"}</summary>
      <p className="mt-3 leading-relaxed break-words whitespace-pre-wrap">
        {cuts.slice(0, -1).map((start, i) => {
          const part = shown.slice(start, cuts[i + 1]).join("");
          return passages.some((p) => p.start <= start && start < p.end) ? (
            <mark key={start} className="rounded-sm bg-mark box-decoration-clone text-text">
              {part}
            </mark>
          ) : (
            part
          );
        })}
      </p>
    </details>
  );
}

function AskAi({ text, count, explanation, onDone }: { text: string; count: number; explanation: Explanation | null; onDone: (e: Explanation) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const ask = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/explain", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const body = await response.json().catch(() => null);
      if (response.ok && typeof body?.summary === "string" && body.evidence?.length === count) onDone(body);
      else setError(body?.error ?? "The AI explanation was interrupted. Try again.");
    } catch {
      setError("We couldn’t connect. Check your internet connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 rounded-lg bg-canvas p-4">
      {explanation ? (
        <div role="status">
          <p>{explanation.summary}</p>
          <p className="mt-2 text-sm text-muted">Written by AI from the evidence below. It can be wrong, and it didn’t change the rating.</p>
        </div>
      ) : busy ? (
        <Working title="Writing an explanation" detail="This usually takes a few seconds. The result above is already complete." />
      ) : (
        <>
          <Button kind="secondary" onClick={() => void ask()}>
            {error ? "Try the AI explanation again" : "Explain with AI"}
          </Button>
          <p className="mt-2 text-sm text-muted">
            Optional. This sends your message to our server and on to Anthropic’s Claude, which may keep it for up to 30 days.
          </p>
          {error && (
            <div className="mt-3">
              <ErrorNote message={error} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
