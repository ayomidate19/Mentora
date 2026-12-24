import { AppError } from "./errors";
import { loadProfile, mutateProfile, requireSet } from "./store";
import type { ActiveSession, Profile, PublicProfile } from "./types";

export const SESSION_LENGTHS = [15, 25, 50, 90];
const MINUTE = 60_000;
/** The browser's countdown can finish a moment before the server's. */
const TOLERANCE = 2_000;
const MAX_SESSIONS = 500;
const MAX_REMINDERS = 50;

const elapsed = (s: ActiveSession, now: number) =>
  s.elapsedMs + (s.runningSince ? now - Date.parse(s.runningSince) : 0);

function record(profile: Profile, session: ActiveSession, minutes: number, completed: boolean, endedAt: number) {
  profile.sessions = [
    ...profile.sessions,
    {
      id: session.id,
      goal: session.goal,
      setTitle: session.setTitle,
      plannedMinutes: session.plannedMinutes,
      minutes,
      completed,
      endedAt: new Date(endedAt).toISOString(),
    },
  ].slice(-MAX_SESSIONS);
  profile.active = null;
}

/** Saves a session whose time ran out, even if the app was closed when it did. */
export function settle(profile: Profile, now: number): boolean {
  const s = profile.active;
  if (!s?.runningSince) return false;
  const over = elapsed(s, now) - s.plannedMinutes * MINUTE;
  if (over < -TOLERANCE) return false;
  record(profile, s, s.plannedMinutes, true, now - Math.max(over, 0));
  return true;
}

export function toPublicProfile({ active, sessions, reminders }: Profile, now = Date.now()): PublicProfile {
  return {
    active: active && {
      id: active.id,
      goal: active.goal,
      setId: active.setId,
      setTitle: active.setTitle,
      plannedMinutes: active.plannedMinutes,
      remainingMs: Math.max(0, active.plannedMinutes * MINUTE - elapsed(active, now)),
      running: active.runningSince !== null,
    },
    sessions,
    reminders: [...reminders].sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
  };
}

export async function currentProfile(learnerId: string): Promise<PublicProfile> {
  const profile = await loadProfile(learnerId);
  if (!settle(structuredClone(profile), Date.now())) return toPublicProfile(profile);
  return toPublicProfile(await mutateProfile(learnerId, (p) => void settle(p, Date.now())));
}

export type ProfileAction =
  | { type: "session-start"; goal: string; minutes: number; setId: string | null }
  | { type: "session-pause" | "session-resume" | "session-end" | "session-discard" }
  | { type: "reminder-add"; setId: string; topicId: string; dueAt: string }
  | { type: "reminder-move"; id: string; dueAt: string }
  | { type: "reminder-remove"; id: string };

function futureDate(value: string, now: number) {
  const time = Date.parse(value);
  if (!(time > now)) throw new AppError("Choose a time in the future.");
  if (time > now + 366 * 24 * 60 * MINUTE) throw new AppError("Choose a time within the next year.");
  return new Date(time).toISOString();
}

export async function updateProfile(learnerId: string, action: ProfileAction): Promise<PublicProfile> {
  const needsSet = (action.type === "session-start" || action.type === "reminder-add") && action.setId;
  const set = needsSet ? await requireSet(learnerId, needsSet) : null;

  const profile = await mutateProfile(learnerId, (p) => {
    const now = Date.now();
    const settled = settle(p, now);
    switch (action.type) {
      case "session-start":
        if (p.active) throw new AppError("A session is already running. End it before you start another.", 409, "conflict");
        if (!SESSION_LENGTHS.includes(action.minutes)) throw new AppError("Choose one of the session lengths.");
        if (!action.goal.trim()) throw new AppError("Write a goal for this session.");
        p.active = {
          id: crypto.randomUUID(),
          goal: action.goal.trim(),
          setId: set?.id ?? null,
          setTitle: set?.lesson.title ?? null,
          plannedMinutes: action.minutes,
          elapsedMs: 0,
          runningSince: new Date(now).toISOString(),
        };
        return;
      case "session-pause":
        if (p.active?.runningSince) {
          p.active.elapsedMs = elapsed(p.active, now);
          p.active.runningSince = null;
        }
        return;
      case "session-resume":
        if (p.active && !p.active.runningSince) p.active.runningSince = new Date(now).toISOString();
        return;
      case "session-end": {
        if (settled || !p.active) return;
        const minutes = Math.floor(elapsed(p.active, now) / MINUTE);
        if (minutes < 1) p.active = null;
        else record(p, p.active, minutes, false, now);
        return;
      }
      case "session-discard":
        if (!settled) p.active = null;
        return;
      case "reminder-add": {
        const topic = set?.lesson.topics.find((t) => t.id === action.topicId);
        if (!set || !topic) throw new AppError("Choose a topic to review.");
        const dueAt = futureDate(action.dueAt, now);
        if (p.reminders.length >= MAX_REMINDERS) {
          throw new AppError(`You have ${MAX_REMINDERS} reminders. Clear some before you add another.`, 409, "limit");
        }
        p.reminders.push({
          id: crypto.randomUUID(),
          setId: set.id,
          setTitle: set.lesson.title,
          topicId: topic.id,
          topicName: topic.name,
          dueAt,
          createdAt: new Date(now).toISOString(),
        });
        return;
      }
      case "reminder-move": {
        const reminder = p.reminders.find((r) => r.id === action.id);
        if (!reminder) throw new AppError("That reminder no longer exists.", 404, "not_found");
        reminder.dueAt = futureDate(action.dueAt, now);
        return;
      }
      case "reminder-remove":
        p.reminders = p.reminders.filter((r) => r.id !== action.id);
    }
  });
  return toPublicProfile(profile);
}

export async function forgetSet(learnerId: string, setId: string) {
  const profile = await loadProfile(learnerId);
  if (!profile.reminders.some((r) => r.setId === setId) && profile.active?.setId !== setId) return;
  await mutateProfile(learnerId, (p) => {
    p.reminders = p.reminders.filter((r) => r.setId !== setId);
    if (p.active?.setId === setId) p.active.setId = null;
  });
}
