"use client";

import { useRef, useState } from "react";
import { inspectAddress, type AddressReport } from "@/lib/links";
import type { Level } from "@/lib/types";
import { Rating } from "./rating";
import { Button, ErrorNote, styles } from "./ui";

const TEXT: Record<Level, { reason: string; advice: string }> = {
  high: { reason: "This address is built in a way that can disguise where it goes.", advice: "Don’t open it. Use the organization’s official app, or type its known web address yourself." },
  some: { reason: "Something about this address makes it hard to tell where it goes.", advice: "Reach the site another way if you can, through an official app or a search you do yourself." },
  low: { reason: "We saw little or nothing unusual in how this address is built.", advice: "That doesn’t mean the site is safe. If you weren’t expecting the link, go to the site yourself instead." },
};

export function LinkCheck() {
  const [value, setValue] = useState("");
  const [result, setResult] = useState<{ report: AddressReport; run: number } | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    const report = inspectAddress(value);
    if ("error" in report) {
      setError(report.error);
      setResult(null);
      input.current?.focus();
    } else {
      setError("");
      setResult({ report, run: (result?.run ?? 0) + 1 });
    }
  };

  return (
    <div className="grid gap-6">
      <form onSubmit={check} noValidate className={styles.card}>
        <label htmlFor="address" className="font-semibold">
          Web address
        </label>
        <p id="address-help" className="text-muted">
          Copy the link without opening it. On a phone, press and hold it, then choose Copy.
        </p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            ref={input}
            id="address"
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby="address-help"
            aria-invalid={Boolean(error)}
            value={value}
            placeholder="https://"
            onChange={(e) => {
              setValue(e.target.value);
              setResult(null);
              setError("");
            }}
            className="min-h-11 w-full min-w-0 flex-1 rounded-lg border border-field bg-surface px-3 placeholder:text-muted"
          />
          <Button type="submit">Inspect link</Button>
        </div>
        {error && (
          <div className="mt-3">
            <ErrorNote message={error} />
          </div>
        )}
        <p className="mt-4 text-sm text-muted">
          This checks how the address is built. We never open it, so we can’t tell you whether the website is safe.
        </p>
      </form>

      {result && <Result key={result.run} report={result.report} />}
    </div>
  );
}

function Result({ report }: { report: AddressReport }) {
  return (
    <>
      <Rating level={report.level} {...TEXT[report.level]} footnote="This is a check of the address only. It doesn’t prove that a website is safe or harmful." />

      {report.problems.length > 0 && (
        <section aria-labelledby="unusual" className={styles.card}>
          <h2 id="unusual" className="text-lg font-semibold">
            What’s unusual
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            {report.problems.map((p) => (
              <li key={p.text}>{p.text}</li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="parts" className={styles.card}>
        <h2 id="parts" className="text-lg font-semibold">
          The address, part by part
        </h2>
        <p className="mt-1 break-all text-muted">{report.address}</p>
        <dl className="mt-2 divide-y divide-line">
          {report.parts.map((part) => (
            <div key={part.name} className="grid gap-x-4 py-3 last:pb-0 sm:grid-cols-[10rem_1fr]">
              <dt className={part.name === "Site" ? "font-semibold" : "text-muted"}>{part.name}</dt>
              <dd className="min-w-0">
                <span className={`break-all ${part.name === "Site" ? "font-semibold" : ""}`}>{part.value}</span>
                <span className="block text-sm text-muted">{part.note}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-muted">The brackets stop the address being clicked by accident.</p>
      </section>
    </>
  );
}
