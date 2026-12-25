"use client";

import { CircleAlert, Info, Search } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Level } from "@/lib/types";

const LEVELS = {
  high: { label: "High risk", icon: CircleAlert, tone: "bg-high-bg text-high" },
  some: { label: "Needs a closer look", icon: Search, tone: "bg-some-bg text-some" },
  low: { label: "Low concern", icon: Info, tone: "bg-low-bg text-low" },
} satisfies Record<Level, object>;

/** The overall assessment. It takes focus when it appears, so keyboard and screen reader users land on it. */
export function Rating({ level, reason, advice, footnote }: { level: Level; reason: string; advice: string; footnote: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { label, icon: Icon, tone } = LEVELS[level];
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <section className={`rounded-xl p-5 sm:p-6 ${tone}`}>
      <h2 ref={heading} tabIndex={-1} className="flex items-center gap-2.5 text-2xl font-semibold outline-none">
        <Icon size={26} aria-hidden className="shrink-0" />
        {label}
      </h2>
      <p className="mt-2 text-lg text-text">{reason}</p>
      <p className="mt-1 text-text">{advice}</p>
      <p className="mt-4 text-sm text-text">{footnote}</p>
    </section>
  );
}
