"use client";

import { useEffect, useState } from "react";
import type { Reminder } from "@/lib/types";
import { useOverview } from "./app-shell";

/** The current time, refreshed every `interval` milliseconds. */
export function useNow(interval: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(timer);
  }, [interval]);
  return now;
}

/** Milliseconds left in the current session, or null without one. */
export function useCountdown(): number | null {
  const { overview, receivedAt } = useOverview();
  const now = useNow(500);
  const active = overview?.profile?.active;
  if (!active) return null;
  return Math.max(0, active.remainingMs - (active.running ? Math.max(0, now - receivedAt) : 0));
}

export function formatClock(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export const reviewHref = (r: Pick<Reminder, "setId" | "topicId">) => `/study/${r.setId}#${r.topicId}`;

export function morningIn(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(9, 0, 0, 0);
  return date;
}
export const tomorrowMorning = () => morningIn(1);

export const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/** The last 7 days, oldest first, ending today. */
export function lastSevenDays() {
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - 6 + i);
    return date;
  });
}
