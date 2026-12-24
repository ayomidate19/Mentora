"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { PublicStudySet } from "@/lib/types";
import { api, ApiError } from "./api";
import { useOverview } from "./app-shell";
import { ErrorNote, PillLink, Skeleton } from "./ui";

interface StudyState {
  set: PublicStudySet;
  /** Calls an endpoint that returns the updated study set, then shows the result everywhere. */
  update: (path: string, init?: RequestInit) => Promise<PublicStudySet>;
}

const StudyContext = createContext<StudyState | null>(null);

export function useStudy() {
  const value = useContext(StudyContext);
  if (!value) throw new Error("useStudy must be used inside StudyProvider");
  return value;
}

export function StudyProvider({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const { refresh } = useOverview();
  const [set, setSet] = useState<PublicStudySet | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  const load = useCallback(
    () =>
      api<PublicStudySet>(`/api/sets/${id}`).then(
        (data) => {
          setSet(data);
          setError(null);
        },
        (e: ApiError) => setError(e),
      ),
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const update = useCallback(
    async (path: string, init: RequestInit = { method: "POST" }) => {
      const next = await api<PublicStudySet>(`/api/sets/${id}/${path}`, init);
      setSet(next);
      void refresh();
      return next;
    },
    [id, refresh],
  );

  const value = useMemo(() => (set ? { set, update } : null), [set, update]);

  if (error?.code === "not_found") {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <h1 className="font-display text-4xl">We couldn’t find that lesson</h1>
        <p className="mt-3 mb-6 text-muted">It may have been deleted, or it was saved in a different browser.</p>
        <PillLink href="/">Go to Home</PillLink>
      </div>
    );
  }
  if (error) return <ErrorNote error={error} onRetry={() => void load()} />;
  if (!value) return <Skeleton />;
  return (
    <StudyContext value={value}>
      <StudyTabs />
      {children}
    </StudyContext>
  );
}

function StudyTabs() {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const base = `/study/${id}`;
  const current = pathname.includes("/follow-up/") ? `${base}/plan` : pathname;
  const tabs = [
    [base, "Lesson"],
    [`${base}/flashcards`, "Flashcards"],
    [`${base}/quiz`, "Quiz"],
    [`${base}/chat`, "Chat"],
    [`${base}/plan`, "Plan"],
  ];
  return (
    <nav aria-label="This lesson" className="-mx-4 mb-7 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-2">
        {tabs.map(([href, label]) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={current === href ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border-2 px-4 font-semibold sm:px-5 ${
                current === href ? "border-strong bg-strong text-on-strong" : "border-line bg-surface hover:border-text"
              }`}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
