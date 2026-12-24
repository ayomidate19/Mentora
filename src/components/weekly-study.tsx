"use client";

import type { StudySession } from "@/lib/types";
import { ColumnChart } from "./column-chart";
import { lastSevenDays } from "./time";

export function thisWeek(sessions: StudySession[]) {
  const [first] = lastSevenDays();
  return sessions.filter((s) => new Date(s.endedAt) >= first);
}

/** Focus minutes for each of the last 7 days. */
export function WeeklyStudy({ sessions }: { sessions: StudySession[] }) {
  const recent = thisWeek(sessions);
  const columns = lastSevenDays().map((day) => {
    const minutes = recent
      .filter((s) => new Date(s.endedAt).toDateString() === day.toDateString())
      .reduce((sum, s) => sum + s.minutes, 0);
    return {
      key: day.toDateString(),
      label: day.toLocaleDateString("en", { weekday: "short" }),
      name: day.toLocaleDateString("en", { weekday: "long", month: "short", day: "numeric" }),
      value: minutes,
      display: `${minutes} min`,
    };
  });
  const top = Math.max(...columns.map((c) => c.value));
  const max = [30, 60, 120, 180, 240, 360, 480].find((m) => m >= top) ?? Math.ceil(top / 120) * 120;
  return <ColumnChart title="Study minutes over the last 7 days" columns={columns} max={max} unit="m" />;
}
