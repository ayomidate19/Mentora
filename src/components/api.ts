"use client";

import { useCallback, useRef, useState } from "react";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError("We couldn't reach Mentora. Check your connection and try again.", "offline");
  }
  const body = await response.json().catch(() => null);
  // The host sends its own page, not JSON, when it stops a slow request.
  if (response.status === 504 && !body?.error) {
    throw new ApiError("That took too long and was stopped. Try again.", "timeout");
  }
  if (!response.ok || !body) {
    throw new ApiError(body?.error ?? "Something went wrong. Try again.", body?.code ?? "unknown");
  }
  return body as T;
}

export const sendJson = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

/** Tracks one async action. Ignores repeat calls while the first is still running. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const busy = useRef(false);

  const run = useCallback(async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError("Something went wrong. Try again.", "unknown"));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }, []);

  return { pending, error, run, setError };
}
