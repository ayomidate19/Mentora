import { useMemo, useSyncExternalStore } from "react";

// Practice scores, kept in this browser only, and only after the person asks for it.
// A round is three numbers. Messages and addresses never come near this file.

const KEY = "cluecloak-scores";
const MAX_ROUNDS = 20;

export interface Round {
  at: number;
  right: number;
  total: number;
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Null means saving is off. Anything unreadable is dropped. */
export function parseRounds(raw: string | null): Round[] | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.flatMap((r): Round[] =>
      Number.isFinite(r?.at) && Number.isInteger(r.right) && Number.isInteger(r.total) && r.right >= 0 && r.total > 0 && r.right <= r.total
        ? [{ at: r.at, right: r.right, total: r.total }]
        : [],
    );
  } catch {
    return [];
  }
}

function write(rounds: Round[] | null): boolean {
  try {
    if (rounds) localStorage.setItem(KEY, JSON.stringify(rounds.slice(-MAX_ROUNDS)));
    else localStorage.removeItem(KEY);
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

/** Turns saving on if it was off. Returns false if the browser refused. */
export const saveRound = (round: Round) => write([...(parseRounds(read()) ?? []), round]);
export const savingIsOn = () => read() !== null;
export const deleteScores = () => write(null);

export function useScores(): Round[] | null {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return useMemo(() => parseRounds(raw), [raw]);
}
