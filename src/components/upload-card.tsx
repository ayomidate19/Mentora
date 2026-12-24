"use client";

import { FileText, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AppError } from "@/lib/errors";
import { extractNotes, MAX_FILE_BYTES } from "@/lib/extract";
import type { PublicStudySet } from "@/lib/types";
import { api, ApiError, sendJson, useAction } from "./api";
import { useOverview } from "./app-shell";
import { ErrorNote, Working } from "./ui";

const SAMPLE = "/samples/how-memory-works.pdf";

export function UploadCard() {
  const router = useRouter();
  const { overview, refresh } = useOverview();
  const { pending, error, run, setError } = useAction();
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const sampleMode = overview?.aiMode === "sample";

  const upload = (file: File) => {
    if (!/\.(pdf|txt)$/i.test(file.name)) {
      return setError(new ApiError("Upload a PDF or TXT file.", "type"));
    }
    if (file.size > MAX_FILE_BYTES) {
      return setError(new ApiError("That file is over 10 MB. Try one chapter at a time.", "size"));
    }
    setFileName(file.name);
    void run(async () => {
      const notes = await extractNotes(file).catch((e: unknown) => {
        throw e instanceof AppError ? new ApiError(e.message, e.code) : e;
      });
      const set = await api<PublicStudySet>(
        "/api/sets",
        sendJson("POST", { fileName: file.name.slice(-300), ...notes }),
      );
      void refresh();
      router.push(`/study/${set.id}`);
    });
  };

  const openSample = async () => {
    const response = await fetch(SAMPLE).catch(() => null);
    if (!response?.ok) return setError(new ApiError("The sample lecture didn't load. Try again.", "sample"));
    upload(new File([await response.blob()], "how-memory-works.pdf", { type: "application/pdf" }));
  };

  if (pending) {
    return (
      <Working title={`Reading ${fileName}`} detail="Mentora is pulling out the main ideas and explaining them. Keep this page open." />
    );
  }

  return (
    <section aria-labelledby="upload-title" className="grid gap-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (file) upload(file);
        }}
        className={`rounded-3xl border-2 border-dashed p-6 ${
          dragging ? "border-accent bg-accent-soft" : "border-line bg-surface"
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-indigo text-ink">
            <Upload size={26} aria-hidden />
          </span>
          <div className="min-w-0 flex-1 basis-52">
            <h2 id="upload-title" className="text-xl font-semibold">
              Add lecture notes
            </h2>
            <p className="text-muted">Drop a PDF or TXT here, up to 10 MB.</p>
          </div>
          <input
            ref={input}
            type="file"
            accept=".pdf,.txt,application/pdf,text/plain"
            aria-label="Lecture notes file"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload(file);
            }}
          />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="min-h-12 rounded-full bg-strong px-6 font-semibold text-on-strong"
            >
              Choose file
            </button>
            <button
              type="button"
              onClick={() => void openSample()}
              className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-line px-5 font-semibold hover:border-text"
            >
              <FileText size={19} aria-hidden />
              Try the sample lecture
            </button>
          </div>
        </div>
        {sampleMode && (
          <p className="mt-5 border-t border-line pt-4 text-muted">
            Sample mode is on because no AI credentials are set. The sample lecture uses prewritten lessons and
            questions, but your grades and progress are real. The README explains how to turn on AI for your own notes.
          </p>
        )}
        {overview?.storage === "temporary" && (
          <p className="mt-5 border-t border-line pt-4 text-muted">
            <strong className="text-text">Progress here is temporary.</strong> This copy of Mentora has no database, so
            lessons and scores can disappear at any time. The README explains how to connect one.
          </p>
        )}
      </div>
      {error && <ErrorNote error={error} />}
    </section>
  );
}
