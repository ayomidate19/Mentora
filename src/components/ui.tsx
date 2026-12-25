"use client";

import { CircleAlert, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 font-medium disabled:opacity-60";
export const styles = {
  primary: `${base} bg-accent text-on-accent hover:bg-accent-hover`,
  secondary: `${base} border border-field bg-surface hover:bg-canvas`,
  link: "font-medium text-accent underline underline-offset-4 hover:text-accent-hover",
  card: "rounded-xl border border-line bg-surface p-5 sm:p-6",
};

export function Button({ kind = "primary", className = "", ...props }: React.ComponentProps<"button"> & { kind?: "primary" | "secondary" | "link" }) {
  return <button type="button" {...props} className={`${styles[kind]} ${className}`} />;
}

/** Shows elapsed time after a few seconds, because the real progress isn't known. */
export function Working({ title, detail }: { title: string; detail: string }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="flex items-start gap-3">
      <LoaderCircle className="mt-0.5 shrink-0 animate-spin text-accent" size={20} aria-hidden />
      <div role="status">
        <p className="font-medium">{title}</p>
        <p className="text-muted">{detail}</p>
      </div>
      <span aria-hidden className="ml-auto text-sm text-muted tabular-nums">
        {seconds > 3 ? `${seconds}s` : ""}
      </span>
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-high">
      <CircleAlert className="mt-0.5 shrink-0" size={20} aria-hidden />
      <span>{message}</span>
    </p>
  );
}
