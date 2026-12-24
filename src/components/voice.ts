"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Speech in and out through the browser's own Web Speech API. Mentora only ever receives
 * text: nothing here touches, stores or uploads audio.
 */

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | undefined {
  const w = window as unknown as Record<string, RecognitionClass | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const INPUT_ERRORS: Record<string, string> = {
  "not-allowed":
    "Mentora can't use your microphone. Allow it in your browser's site settings, then try again. You can keep typing in the meantime.",
  "service-not-allowed":
    "Your browser has speech recognition turned off. On a Mac, check that Dictation is on, or type your question instead.",
  "audio-capture": "No microphone was found. Connect one and try again, or type your question.",
  "no-speech": "We didn't hear anything. Check your microphone and try again.",
  network:
    "Your browser couldn't reach its speech service. Check your connection, try Chrome or Safari, or type your question.",
  "language-not-supported": "Your browser can't recognize speech in this language. Type your question instead.",
};

export type ListenState = "idle" | "starting" | "listening";

export function useSpeechInput(onText: (text: string) => void) {
  // Only used after the study set has loaded, so window is always available here.
  const [supported] = useState(() => Boolean(recognitionClass()));
  const [state, setState] = useState<ListenState>("idle");
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const current = useRef<Recognition | null>(null);
  const deliver = useRef(onText);

  useEffect(() => {
    deliver.current = onText;
  });

  const cancel = useCallback(() => {
    const recognition = current.current;
    current.current = null;
    recognition?.abort();
    setState("idle");
    setTranscript("");
  }, []);

  useEffect(() => cancel, [cancel]);

  const start = useCallback(() => {
    const Class = recognitionClass();
    if (!Class || current.current) return;
    setError("");
    setTranscript("");
    setState("starting");

    const recognition = new Class();
    current.current = recognition;
    const mine = () => current.current === recognition;
    let heard = "";
    let failed = "";
    recognition.lang = navigator.language || "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onstart = () => mine() && setState("listening");
    recognition.onresult = ({ results }) => {
      if (!mine()) return;
      heard = Array.from(results, (r) => r[0].transcript).join("").trim();
      setTranscript(heard);
    };
    recognition.onerror = (event) => {
      failed = event.error;
    };
    recognition.onend = () => {
      if (!mine()) return;
      current.current = null;
      setState("idle");
      setTranscript("");
      if (heard && (!failed || failed === "no-speech")) deliver.current(heard);
      else setError(INPUT_ERRORS[failed || "no-speech"] ?? "Listening stopped unexpectedly. Try again, or type your question.");
    };
    try {
      recognition.start();
    } catch {
      current.current = null;
      setState("idle");
      setError("Listening couldn't start. Try again, or type your question.");
    }
  }, []);

  /** Stop listening and send what was heard. */
  const finish = useCallback(() => current.current?.stop(), []);

  return { supported, state, transcript, error, start, finish, cancel };
}

export type SpeakState = "loading" | "playing" | "paused";

/** Short pieces, because some browsers cut off long utterances. */
export function splitForSpeech(text: string): string[] {
  const sentences = text.match(/[^.!?]+(?:[.!?]+["”’')]*|$)/g) ?? [text];
  const chunks: string[] = [];
  for (const sentence of sentences.map((s) => s.trim()).filter(Boolean)) {
    const last = chunks.at(-1);
    if (last && last.length + sentence.length < 160) chunks[chunks.length - 1] = `${last} ${sentence}`;
    else chunks.push(sentence);
  }
  return chunks;
}

export function useSpeechOutput() {
  const [supported] = useState(() => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window);
  const [active, setActive] = useState<{ id: string; state: SpeakState } | null>(null);
  const [error, setError] = useState("");
  const run = useRef(0);
  // Chrome can drop utterances that nothing refers to, so hold on to them.
  const queue = useRef<SpeechSynthesisUtterance[]>([]);

  const stop = useCallback(() => {
    run.current++;
    queue.current = [];
    if ("speechSynthesis" in window) {
      // Some browsers stay paused after cancel unless they are resumed first.
      window.speechSynthesis.resume();
      window.speechSynthesis.cancel();
    }
    setActive(null);
    setError("");
  }, []);

  useEffect(() => stop, [stop]);

  const speak = useCallback(
    (id: string, text: string) => {
      if (!("speechSynthesis" in window)) return;
      stop();
      const mine = run.current;
      const fail = () => {
        if (run.current !== mine) return;
        stop();
        setError("Your browser couldn't read this aloud. You can still read it here, or press Listen to try again.");
      };
      setActive({ id, state: "loading" });
      let started = false;
      const timer = setTimeout(fail, 6000);
      queue.current = splitForSpeech(text).map((part, i, parts) => {
        const utterance = new SpeechSynthesisUtterance(part);
        utterance.lang = document.documentElement.lang || "en";
        if (i === 0) {
          utterance.onstart = () => {
            started = true;
            clearTimeout(timer);
            if (run.current === mine) setActive({ id, state: "playing" });
          };
        }
        if (i === parts.length - 1) {
          utterance.onend = () => {
            clearTimeout(timer);
            // Some browsers skip speech without an error, for example when audio is blocked.
            if (!started) fail();
            else if (run.current === mine) setActive(null);
          };
        }
        utterance.onerror = (event) => {
          clearTimeout(timer);
          if (event.error !== "interrupted" && event.error !== "canceled") fail();
        };
        return utterance;
      });
      for (const utterance of queue.current) window.speechSynthesis.speak(utterance);
    },
    [stop],
  );

  const pause = useCallback(() => {
    window.speechSynthesis.pause();
    setActive((a) => a && { ...a, state: "paused" });
  }, []);
  const resume = useCallback(() => {
    window.speechSynthesis.resume();
    setActive((a) => a && { ...a, state: "playing" });
  }, []);

  return { supported, active, error, speak, pause, resume, stop };
}
