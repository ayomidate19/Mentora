"use client";

import { ArrowRight, LoaderCircle, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ApiError } from "./api";

const pill =
  "group inline-flex min-h-12 items-center justify-center gap-4 rounded-full py-1.5 pr-1.5 pl-6 text-lg font-semibold disabled:opacity-50";
const tones = {
  ink: "bg-ink text-cream",
  strong: "bg-strong text-on-strong",
};
const knobs = {
  ink: "bg-cream text-ink",
  strong: "bg-on-strong text-strong",
};

type PillProps = { children: React.ReactNode; tone?: keyof typeof tones; className?: string };

function Knob({ tone }: { tone: keyof typeof tones }) {
  return (
    <span className={`grid size-9 place-items-center rounded-full transition-transform group-hover:translate-x-0.5 ${knobs[tone]}`}>
      <ArrowRight size={20} aria-hidden />
    </span>
  );
}

export function PillLink({ children, tone = "strong", className = "", href }: PillProps & { href: string }) {
  return (
    <Link href={href} className={`${pill} ${tones[tone]} ${className}`}>
      {children}
      <Knob tone={tone} />
    </Link>
  );
}

export function PillButton({
  children,
  tone = "strong",
  className = "",
  ...props
}: PillProps & React.ComponentProps<"button">) {
  return (
    <button type="button" {...props} className={`${pill} ${tones[tone]} ${className}`}>
      {children}
      <Knob tone={tone} />
    </button>
  );
}

export function Bar({ value, color, label }: { value: number; color: string; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-3.5 overflow-hidden rounded-full bg-bar"
    >
      <div className={`h-full rounded-full transition-[width] duration-700 ${color}`} style={{ width: `${value}%` }} />
    </div>
  );
}

export const barColor = (index: number) =>
  ["bg-leaf", "bg-sun", "bg-indigo", "bg-coral", "bg-mint"][index % 5];

/** AI work has no real percentage, so this shows elapsed time instead of a made-up one. */
export function Working({ title, detail }: { title: string; detail: string }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="flex items-start gap-4 rounded-3xl bg-mint p-6 text-ink">
      <LoaderCircle className="mt-1 shrink-0 animate-spin" size={24} aria-hidden />
      <div role="status">
        <p className="text-lg font-semibold">{title}</p>
        <p>{detail}</p>
      </div>
      <span aria-hidden className="ml-auto text-sm tabular-nums">
        {seconds > 2 ? `${seconds}s` : ""}
      </span>
    </div>
  );
}

export function ErrorNote({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl border-2 border-danger bg-surface p-5">
      <TriangleAlert className="shrink-0 text-danger" size={24} aria-hidden />
      <p className="min-w-0 flex-1 basis-56">{error.message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-full border-2 border-current px-5 font-semibold hover:bg-canvas"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function Skeleton() {
  return (
    <div role="status" className="grid gap-4">
      <span className="sr-only">Loading</span>
      <div className="h-56 animate-pulse rounded-3xl bg-bar" />
      <div className="h-28 animate-pulse rounded-3xl bg-bar" />
      <div className="h-28 animate-pulse rounded-3xl bg-bar" />
    </div>
  );
}
