"use client";

import { GraduationCap, Keyboard, LoaderCircle, Mic, Pause, Play, SendHorizontal, Square, Volume2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { sendJson, useAction } from "@/components/api";
import { useOverview } from "@/components/app-shell";
import { SourceLine } from "@/components/source-line";
import { useStudy } from "@/components/study";
import { ErrorNote } from "@/components/ui";
import { useSpeechInput, useSpeechOutput } from "@/components/voice";
import type { ChatMessage } from "@/lib/types";

const SAMPLE_QUESTIONS = [
  "Why does rereading feel like it works?",
  "Is cramming ever useful?",
  "Which part of the brain stores memories?",
];

type Via = "text" | "voice";
const round = "grid size-11 shrink-0 place-items-center rounded-full";

export default function ChatPage() {
  const { set, update } = useStudy();
  const { overview } = useOverview();
  const { pending, error, run } = useAction();
  const [mode, setMode] = useState<Via>("text");
  const [draft, setDraft] = useState("");
  /** The question being answered, or the one that failed and can be retried. */
  const [asked, setAsked] = useState<{ text: string; via: Via } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const output = useSpeechOutput();
  const readAloud = useRef(false);

  const ask = (text: string, via: Via) => {
    const question = text.trim().slice(0, 1000);
    if (!question || pending) return;
    output.stop();
    readAloud.current = via === "voice";
    setAsked({ text: question, via });
    setDraft("");
    void run(async () => {
      const next = await update("chat", sendJson("POST", { text: question, via }));
      setAsked(null);
      const reply = next.chat.at(-1);
      // Switching to text while waiting also means "don't read it out".
      if (reply && readAloud.current) output.speak(reply.id, reply.text);
    });
  };
  const input = useSpeechInput((text) => ask(text, "voice"));

  const count = set.chat.length;
  useEffect(() => {
    if (count || asked) end.current?.scrollIntoView({ block: "end" });
  }, [count, asked, error]);

  const switchTo = (next: Via) => {
    if (next === "text") {
      input.cancel();
      output.stop();
      readAloud.current = false;
    }
    setMode(next);
  };

  const sample = set.mode === "sample" && overview?.aiMode === "sample";
  const suggestions = sample
    ? SAMPLE_QUESTIONS
    : [...set.lesson.topics.slice(0, 2).map((t) => `Explain ${t.name.toLowerCase()} in one minute`), "What should I remember most from these notes?"];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-5xl leading-[1.15]">Ask about your notes</h1>
        {count > 0 && <ClearChat disabled={pending} onCleared={output.stop} />}
      </div>
      <p className="mt-2 text-muted">
        Answers come only from {set.fileName}. Mentora says so when your notes don’t cover something.
      </p>

      <div role="log" aria-label="Conversation" className="mt-7 grid gap-5">
        {set.chat.map((m) =>
          m.role === "student" ? (
            <Question key={m.id} text={m.text} via={m.via} />
          ) : (
            <Answer key={m.id} message={m} output={output} />
          ),
        )}
        {asked && <Question text={asked.text} via={asked.via} />}
        {pending && asked && (
          <p role="status" className="flex items-center gap-3 text-muted">
            <LoaderCircle size={20} className="animate-spin" aria-hidden />
            Looking through your notes
          </p>
        )}
      </div>

      {!count && !asked && (
        <div>
          <h2 className="mb-3 font-semibold">{sample ? "In sample mode you can ask" : "You could start with"}</h2>
          <ul className="flex flex-wrap gap-2.5">
            {suggestions.map((s) => (
              <li key={s}>
                <Suggestion text={s} onClick={() => ask(s, mode)} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && asked && (
        <div className="mt-5">
          <ErrorNote error={error} onRetry={error.code === "needs_credentials" ? undefined : () => ask(asked.text, asked.via)} />
        </div>
      )}
      {sample && count > 0 && !pending && (
        <ul aria-label="Sample questions" className="mt-6 flex flex-wrap gap-2.5">
          {suggestions.map((s) => (
            <li key={s}>
              <Suggestion text={s} onClick={() => ask(s, mode)} />
            </li>
          ))}
        </ul>
      )}
      <div ref={end} className="scroll-mb-80" />

      <div className="sticky bottom-28 mt-8 rounded-[2rem] border border-line bg-surface p-3 shadow-lg md:bottom-4">
        {mode === "text" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft, "text");
            }}
            className="flex items-end gap-2"
          >
            <label htmlFor="question" className="sr-only">
              Your question
            </label>
            <textarea
              id="question"
              rows={1}
              maxLength={1000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  ask(draft, "text");
                }
              }}
              placeholder="Ask about this lesson"
              className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none rounded-3xl bg-transparent px-4 py-2 placeholder:text-muted"
            />
            <button
              type="button"
              onClick={() => switchTo("voice")}
              aria-label="Switch to voice"
              className={`${round} border border-line hover:border-text`}
            >
              <Mic size={20} aria-hidden />
            </button>
            <button
              type="submit"
              disabled={pending || !draft.trim()}
              aria-label="Send question"
              className={`${round} bg-indigo text-ink disabled:opacity-50`}
            >
              <SendHorizontal size={20} aria-hidden />
            </button>
          </form>
        ) : (
          <VoicePanel input={input} busy={pending} speaking={output.active !== null} onListen={output.stop} onText={() => switchTo("text")} canSpeak={output.supported} />
        )}
        {output.error && (
          <p role="alert" className="px-4 pt-2 text-danger">
            {output.error}
          </p>
        )}
      </div>
    </div>
  );
}

function Suggestion({ text, onClick }: { text: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 rounded-3xl border-2 border-line bg-surface px-5 py-2 text-left font-medium hover:border-text"
    >
      {text}
    </button>
  );
}

function Question({ text, via }: { text: string; via?: Via }) {
  return (
    <div className="ml-auto max-w-[85%] rounded-3xl rounded-tr-md border-2 border-accent bg-accent-soft px-5 py-3.5">
      <span className="sr-only">You asked: </span>
      <p className="break-words whitespace-pre-wrap">{text}</p>
      {via === "voice" && (
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
          <Mic size={14} aria-hidden /> Spoken
        </p>
      )}
    </div>
  );
}

function Answer({ message, output }: { message: ChatMessage; output: ReturnType<typeof useSpeechOutput> }) {
  const mine = output.active?.id === message.id ? output.active.state : null;
  const control = "inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink/30 px-4 font-semibold hover:border-ink";
  return (
    <div className="flex items-start gap-3">
      <span className="hidden size-12 shrink-0 place-items-center rounded-full bg-mint text-ink sm:grid">
        <GraduationCap size={24} aria-hidden />
      </span>
      <div
        className={`on-color grid min-w-0 flex-1 gap-4 rounded-3xl rounded-tl-md px-5 py-4 text-ink sm:px-6 ${
          message.kind === "not-in-notes" ? "bg-sun" : "bg-mint"
        }`}
      >
        <div>
          {message.kind === "not-in-notes" && <p className="font-semibold">Not in your notes</p>}
          <span className="sr-only">Mentora: </span>
          <p className="text-lg whitespace-pre-wrap">{message.text}</p>
        </div>
        {message.sources && message.sources.length > 0 && (
          <div className="grid gap-3 border-t border-ink/20 pt-4">
            {message.sources.map((s) => (
              <SourceLine key={s.quote} source={s} />
            ))}
          </div>
        )}
        {output.supported && (
          <div className="flex flex-wrap gap-2">
            {!mine && (
              <button type="button" onClick={() => output.speak(message.id, message.text)} className={control}>
                <Volume2 size={18} aria-hidden /> Listen
              </button>
            )}
            {mine === "loading" && (
              <span role="status" className="inline-flex min-h-11 items-center gap-2 font-semibold">
                <LoaderCircle size={18} className="animate-spin" aria-hidden /> Starting audio
              </span>
            )}
            {mine === "playing" && (
              <button type="button" onClick={output.pause} className={control}>
                <Pause size={18} aria-hidden /> Pause
              </button>
            )}
            {mine === "paused" && (
              <button type="button" onClick={output.resume} className={control}>
                <Play size={18} aria-hidden /> Resume
              </button>
            )}
            {mine && (
              <button type="button" onClick={output.stop} className={control}>
                <Square size={16} aria-hidden /> Stop
              </button>
            )}
            {mine && mine !== "loading" && (
              <button type="button" onClick={() => output.speak(message.id, message.text)} className={control}>
                <Volume2 size={18} aria-hidden /> Replay
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function VoicePanel({
  input,
  busy,
  speaking,
  canSpeak,
  onListen,
  onText,
}: {
  input: ReturnType<typeof useSpeechInput>;
  busy: boolean;
  speaking: boolean;
  canSpeak: boolean;
  onListen: () => void;
  onText: () => void;
}) {
  const typeButton = (
    <button
      type="button"
      onClick={onText}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-line px-4 font-semibold hover:border-text"
    >
      <Keyboard size={19} aria-hidden /> Type instead
    </button>
  );

  if (!input.supported) {
    return (
      <div className="flex flex-wrap items-center gap-4 p-3">
        <p role="status" className="flex-1 basis-60">
          This browser can’t turn speech into text. Chrome, Edge and Safari can.
          {canSpeak && " You can still press Listen on any answer."}
        </p>
        {typeButton}
      </div>
    );
  }

  const listening = input.state === "listening";
  const status = busy
    ? "Looking through your notes"
    : input.state === "starting"
      ? "Waiting for your microphone. Choose Allow if your browser asks."
      : listening
        ? input.transcript || "Listening. Ask your question."
        : speaking
          ? "Reading the answer aloud. Press the microphone to interrupt."
          : "Press the microphone and ask a question.";

  return (
    <div className="grid gap-3 p-2">
      <div className="flex items-center gap-4">
        <button
          type="button"
          disabled={busy || input.state === "starting"}
          onClick={() => {
            if (listening) return input.finish();
            onListen();
            input.start();
          }}
          aria-label={listening ? "Stop and send" : "Start speaking"}
          className={`grid size-16 shrink-0 place-items-center rounded-full text-ink disabled:opacity-50 ${
            listening ? "listening bg-coral" : "bg-indigo"
          }`}
        >
          {listening ? <Square size={24} aria-hidden /> : <Mic size={28} aria-hidden />}
        </button>
        <p role="status" className="min-w-0 flex-1 text-lg break-words">
          {status}
        </p>
      </div>
      {input.error && (
        <p role="alert" className="text-danger">
          {input.error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {typeButton}
        {input.state !== "idle" && (
          <button
            type="button"
            onClick={input.cancel}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-line px-4 font-semibold hover:border-text"
          >
            <X size={19} aria-hidden /> Cancel
          </button>
        )}
      </div>
      <p className="text-sm text-muted">
        Your browser turns speech into text, and some browsers, such as Chrome, send the audio to their own speech
        service to do it. Mentora never receives or saves audio, only the text.
        {!canSpeak && " This browser can’t read answers aloud."}
      </p>
    </div>
  );
}

function ClearChat({ disabled, onCleared }: { disabled: boolean; onCleared: () => void }) {
  const { update } = useStudy();
  const { pending, error, run } = useAction();
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => dialog.current?.showModal()}
        className="min-h-11 rounded px-1 font-semibold text-accent underline underline-offset-4 disabled:opacity-50"
      >
        Clear chat
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="clear-title"
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl bg-surface p-7 text-text backdrop:bg-ink/60"
      >
        <h2 id="clear-title" className="text-xl font-semibold">
          Clear this conversation?
        </h2>
        <p className="mt-2 text-muted">This deletes every question and answer in this lesson’s chat. You can’t undo it.</p>
        {error && (
          <p role="alert" className="mt-3 text-danger">
            {error.message}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => dialog.current?.close()} className="min-h-11 rounded-full border-2 border-line px-5 font-semibold">
            Keep it
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              void run(async () => {
                await update("chat", { method: "DELETE" });
                onCleared();
                dialog.current?.close();
              })
            }
            className="min-h-11 rounded-full bg-coral px-5 font-semibold text-ink disabled:opacity-50"
          >
            Clear chat
          </button>
        </div>
      </dialog>
    </>
  );
}
