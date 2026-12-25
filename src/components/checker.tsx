"use client";

import { ImageUp } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { AppError } from "@/lib/errors";
import { EXAMPLES } from "@/lib/examples";
import { readScreenshot, unsupported } from "@/lib/ocr";
import { checkMessage, cleanMessage, MAX_CHARS, MIN_CHARS } from "@/lib/rules";
import type { Report as ReportData } from "@/lib/types";
import { LinkCheck } from "./link-check";
import { Report } from "./report";
import { Button, ErrorNote, styles, Working } from "./ui";

const EXAMPLE_IMAGE = "/samples/suspicious-text.png";
const TABS = [
  { id: "message", label: "Message" },
  { id: "link", label: "Link" },
] as const;

export function Checker({ aiOn }: { aiOn: boolean }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("message");
  const [report, setReport] = useState<ReportData | null>(null);
  const [text, setText] = useState("");

  if (report) {
    return (
      <Report
        report={report}
        aiOn={aiOn}
        onReset={() => {
          setReport(null);
          setText("");
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const next = tab === "message" ? "link" : "message";
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <>
      <h1 className="text-2xl font-semibold sm:text-3xl">Check a suspicious message or link</h1>
      <p className="mt-2 max-w-prose text-muted">
        See common warning signs, what they mean, and how to check for yourself. ClueCloak can’t tell you for certain
        whether something is safe.
      </p>

      <div role="tablist" aria-label="What do you want to check?" onKeyDown={onKeyDown} className="mt-6 inline-flex rounded-lg border border-line bg-surface p-1">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            className={`min-h-11 rounded-md px-6 font-medium ${tab === id ? "bg-accent text-on-accent" : "text-muted hover:text-text"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Both stay on the page, so switching doesn't lose what was typed. */}
      <div id="panel-message" role="tabpanel" aria-labelledby="tab-message" hidden={tab !== "message"} className="mt-4">
        <MessageForm text={text} setText={setText} onReport={setReport} aiOn={aiOn} />
      </div>
      <div id="panel-link" role="tabpanel" aria-labelledby="tab-link" hidden={tab !== "link"} className="mt-4">
        <LinkCheck />
      </div>
    </>
  );
}

function MessageForm({ text, setText, onReport, aiOn }: { text: string; setText: (t: string) => void; onReport: (r: ReportData) => void; aiOn: boolean }) {
  // The message lives in memory only. Nothing writes it to storage.
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [fromImage, setFromImage] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const reading = percent !== null;

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    const { length } = cleanMessage(text);
    if (length >= MIN_CHARS && length <= MAX_CHARS) return onReport(checkMessage(text));
    setError(
      !length
        ? "Paste a message first."
        : length < MIN_CHARS
          ? "That’s too short to check. Paste the whole message."
          : `That’s too long. Keep it under ${MAX_CHARS.toLocaleString("en")} characters.`,
    );
    box.current?.focus();
  };

  const readImage = async (file: File) => {
    if (reading) return;
    setError("");
    const problem = unsupported(file);
    if (problem) return setError(problem);
    setPercent(0);
    try {
      setText((await readScreenshot(file, setPercent)).slice(0, MAX_CHARS));
      setFromImage(true);
    } catch (e) {
      setError(e instanceof AppError ? e.message : "We couldn’t read that screenshot. Try again, or paste the text.");
    } finally {
      setPercent(null);
    }
  };
  const readExample = async () => {
    const response = await fetch(EXAMPLE_IMAGE).catch(() => null);
    if (!response?.ok) return setError("The example didn’t load. Try again.");
    await readImage(new File([await response.blob()], "example.png", { type: "image/png" }));
  };

  if (reading) {
    return (
      <div className={styles.card}>
        <Working title={`Reading your screenshot${percent ? `, ${percent}%` : ""}`} detail="This happens on your device. The image isn’t uploaded." />
      </div>
    );
  }

  return (
    <>
      <form
        onSubmit={check}
        noValidate
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (!file) return;
          e.preventDefault();
          void readImage(file);
        }}
        className={`${styles.card} ${dragging ? "outline-2 outline-accent" : ""}`}
      >
        <label htmlFor="message" className="font-semibold">
          Message text
        </label>
        <p id="message-help" className="text-muted">
          {fromImage
            ? "This is the text we read from the screenshot. Fix any mistakes, especially in links, then check it."
            : "Paste a text, email or chat. You can leave out names and account numbers."}
        </p>
        <textarea
          ref={box}
          id="message"
          aria-describedby="message-help"
          aria-invalid={Boolean(error)}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
            if (!e.target.value) setFromImage(false);
          }}
          onPaste={(e) => {
            const file = [...e.clipboardData.files].find((f) => f.type.startsWith("image/"));
            if (!file) return;
            e.preventDefault();
            void readImage(file);
          }}
          rows={8}
          // Some browsers send text to a spelling service, and message text should stay here.
          spellCheck={false}
          autoComplete="off"
          className="mt-3 block w-full resize-y rounded-lg border border-field bg-surface p-3"
        />
        {error && (
          <div className="mt-3">
            <ErrorNote message={error} />
          </div>
        )}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <Button type="submit">Check message</Button>
          <Button kind="secondary" onClick={() => fileInput.current?.click()}>
            <ImageUp size={18} aria-hidden />
            Use a screenshot
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
            aria-label="Screenshot file"
            tabIndex={-1}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void readImage(file);
            }}
          />
        </div>
        <p className="mt-4 text-sm text-muted">
          The check runs in your browser with fixed rules. Your message isn’t saved{aiOn ? ", and it’s only sent anywhere if you ask for an AI explanation afterwards." : " or sent anywhere."}{" "}
          <Link href="/privacy" className={styles.link}>
            How it works
          </Link>
        </p>
      </form>

      <section aria-labelledby="examples" className="mt-6">
        <h2 id="examples" className="font-semibold">
          No message to hand? Fill in a made-up one
        </h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <li key={example.label}>
              <Button
                kind="secondary"
                onClick={() => {
                  setText(example.text);
                  setFromImage(false);
                  setError("");
                  box.current?.focus();
                }}
              >
                {example.label}
              </Button>
            </li>
          ))}
          <li>
            <Button kind="secondary" onClick={() => void readExample()}>
              Screenshot
            </Button>
          </li>
        </ul>
      </section>
    </>
  );
}
