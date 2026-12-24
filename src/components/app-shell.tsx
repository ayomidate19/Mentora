"use client";

import { Bell, BookOpen, ChartNoAxesColumn, House, Moon, Sun, Timer, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ProfileAction } from "@/lib/profile";
import type { Overview, PublicProfile, StudySession } from "@/lib/types";
import { api, ApiError, sendJson } from "./api";
import { formatClock, reviewHref, tomorrowMorning, useCountdown, useNow } from "./time";

interface OverviewState {
  overview: Overview | null;
  error: ApiError | null;
  refresh: () => Promise<void>;
  /** When the profile arrived. The session countdown runs from here. */
  receivedAt: number;
  /** Changes sessions or reminders and shows the result everywhere. */
  act: (action: ProfileAction) => Promise<PublicProfile>;
}

const OverviewContext = createContext<OverviewState>({
  overview: null,
  error: null,
  refresh: async () => {},
  receivedAt: 0,
  act: () => Promise.reject(new Error("AppShell is missing")),
});

export const useOverview = () => useContext(OverviewContext);

export function AppShell({ children }: { children: React.ReactNode }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [receivedAt, setReceivedAt] = useState(0);

  const refresh = useCallback(
    () =>
      api<Overview>("/api/overview").then(
        (data) => {
          setOverview(data);
          setReceivedAt(Date.now());
          setError(null);
        },
        (e: ApiError) => setError(e),
      ),
    [],
  );

  const act = useCallback(async (action: ProfileAction) => {
    const profile = await api<PublicProfile>("/api/profile", sendJson("POST", action));
    setOverview((o) => o && { ...o, profile });
    setReceivedAt(Date.now());
    return profile;
  }, []);

  useEffect(() => {
    void refresh();
    // Catch up after the tab was in the background, where timers run late.
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  const value = useMemo(() => ({ overview, error, refresh, receivedAt, act }), [overview, error, refresh, receivedAt, act]);

  return (
    <OverviewContext value={value}>
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-strong px-5 py-3 text-on-strong focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Header />
      <Notices />
      <main id="main" className="mx-auto w-full max-w-6xl px-4 pt-2 pb-32 sm:px-6 md:pb-16">
        {children}
      </main>
      <Nav className="fixed inset-x-3 bottom-3 z-40 rounded-[1.75rem] border border-line bg-surface p-2 md:hidden" />
    </OverviewContext>
  );
}

function Header() {
  const { overview } = useOverview();
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-4 sm:px-6">
      <Link href="/" className="rounded-lg font-display text-3xl leading-tight tracking-tight">
        Mentora
      </Link>
      {overview?.aiMode === "sample" && (
        <span className="rounded-full bg-sun px-3 py-1 text-sm font-semibold text-ink">Sample mode</span>
      )}
      <Nav className="ml-auto hidden md:block" />
      <div className="ml-auto flex gap-2">
        <ReminderBell />
        <ThemeToggle />
      </div>
    </header>
  );
}

function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme !== "dark";
    if (dark) root.dataset.theme = "dark";
    else delete root.dataset.theme;
    try {
      localStorage.setItem("mentora-theme", dark ? "dark" : "light");
    } catch {
      // The theme still changes for this visit.
    }
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch between light and dark theme"
      className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface hover:border-text"
    >
      <Moon size={20} aria-hidden className="in-data-[theme=dark]:hidden" />
      <Sun size={20} aria-hidden className="hidden in-data-[theme=dark]:block" />
    </button>
  );
}

function ReminderBell() {
  const { overview } = useOverview();
  const now = useNow(15_000);
  const due = overview?.profile?.reminders.filter((r) => Date.parse(r.dueAt) <= now).length ?? 0;
  return (
    <Link
      href="/reminders"
      aria-label={due ? `Reminders, ${due} due` : "Reminders"}
      className="relative grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface hover:border-text"
    >
      <Bell size={20} aria-hidden />
      {due > 0 && <span aria-hidden className="absolute top-0 right-0 size-3.5 rounded-full border-2 border-canvas bg-coral" />}
    </Link>
  );
}

/** Finished sessions and due reminders, shown on every page. */
function Notices() {
  const pathname = usePathname();
  const { overview, act, refresh } = useOverview();
  const now = useNow(15_000);
  const remaining = useCountdown();
  const [seen, setSeen] = useState<string[]>([]);
  const [failed, setFailed] = useState("");
  const active = overview?.profile?.active;

  // The server saves the session once its time is up. Ask it as soon as the countdown ends.
  const timeUp = active?.running === true && remaining === 0;
  useEffect(() => {
    if (timeUp) void refresh();
  }, [timeUp, refresh]);

  const last = overview?.profile?.sessions.at(-1);
  const finished: StudySession | undefined =
    last?.completed && now - Date.parse(last.endedAt) < 60_000 && !seen.includes(last.id) ? last : undefined;
  const reminder =
    pathname === "/reminders" || pathname.endsWith("/quiz")
      ? undefined
      : overview?.profile?.reminders.find((r) => Date.parse(r.dueAt) <= now && !seen.includes(r.id));

  const change = (action: ProfileAction) => {
    setFailed("");
    act(action).catch((e: ApiError) => setFailed(e.message));
  };
  const button = "inline-flex min-h-11 items-center rounded-full border-2 border-ink px-4 font-semibold hover:bg-ink hover:text-cream";
  const hide = (id: string) => (
    <button
      type="button"
      aria-label="Hide this message"
      onClick={() => setSeen((s) => [...s, id])}
      className="grid size-11 place-items-center rounded-full hover:bg-ink/10"
    >
      <X size={20} aria-hidden />
    </button>
  );

  return (
    <div aria-live="polite" className="on-color mx-auto grid w-full max-w-6xl gap-3 px-4 text-ink sm:px-6">
      {finished && (
        <div className="pop mb-3 flex flex-wrap items-center gap-3 rounded-3xl bg-leaf py-3 pr-3 pl-6">
          <p className="flex-1 basis-60">
            <strong>Session complete.</strong> You studied for {finished.minutes} minutes: {finished.goal}
          </p>
          <Link href="/focus" className={button}>
            See your week
          </Link>
          {hide(finished.id)}
        </div>
      )}
      {reminder && (
        <div className="pop mb-3 flex flex-wrap items-center gap-3 rounded-3xl bg-sun py-3 pr-3 pl-6">
          <p className="flex-1 basis-60">
            <strong>Time to review {reminder.topicName.toLowerCase()}.</strong> {failed || `From ${reminder.setTitle}`}
          </p>
          <Link
            href={reviewHref(reminder)}
            onClick={() => change({ type: "reminder-remove", id: reminder.id })}
            className={button}
          >
            Review now
          </Link>
          <button
            type="button"
            onClick={() => change({ type: "reminder-move", id: reminder.id, dueAt: tomorrowMorning().toISOString() })}
            className={button}
          >
            Tomorrow
          </button>
          {hide(reminder.id)}
        </div>
      )}
    </div>
  );
}

function FocusLabel() {
  const { overview } = useOverview();
  const remaining = useCountdown();
  if (remaining === null) return "Focus";
  return (
    <span className="tabular-nums">
      <span className="sr-only">Focus, time left </span>
      {formatClock(remaining)}
      {!overview?.profile?.active?.running && <span className="sr-only">, paused</span>}
    </span>
  );
}

function Nav({ className }: { className: string }) {
  const pathname = usePathname();
  const { overview } = useOverview();
  const id = pathname.match(/^\/study\/([^/]+)/)?.[1] ?? overview?.sets[0]?.id;

  const items = [
    { href: "/", label: "Home", icon: House, active: pathname === "/" },
    ...(id
      ? [{ href: `/study/${id}`, label: "Lesson", icon: BookOpen, active: pathname.startsWith("/study/") }]
      : []),
    { href: "/focus", label: <FocusLabel />, icon: Timer, active: pathname === "/focus" },
    { href: "/progress", label: "Progress", icon: ChartNoAxesColumn, active: pathname === "/progress" },
  ];

  return (
    <nav aria-label="Main" className={className}>
      <ul className="flex justify-around gap-1">
        {items.map(({ href, label, icon: Icon, active }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-16 flex-col items-center gap-0.5 rounded-2xl px-2 py-1 text-sm font-medium md:flex-row md:gap-2 md:rounded-full md:pr-4 md:pl-1 ${
                active ? "text-accent" : "text-muted hover:text-text"
              }`}
            >
              <span className={`grid size-10 place-items-center rounded-full ${active ? "bg-indigo text-ink" : ""}`}>
                <Icon size={21} aria-hidden />
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
