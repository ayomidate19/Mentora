"use client";

import { Check, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { sendJson, useAction } from "@/components/api";
import { SourceLine } from "@/components/source-line";
import { useStudy } from "@/components/study";
import { ErrorNote, PillButton, Working } from "@/components/ui";
import type { CardRating, Flashcard } from "@/lib/types";

/** Cards to review again come first, then new ones, then known ones. */
const order = (card: Flashcard) => (card.rating === "again" ? 0 : card.rating === null ? 1 : 2);
const buildDeck = (cards: Flashcard[], topicId: string) =>
  cards
    .filter((c) => !topicId || c.topicId === topicId)
    .sort((a, b) => order(a) - order(b))
    .map((c) => c.id);

export default function FlashcardsPage() {
  const { set, update } = useStudy();
  const wanted = useSearchParams().get("topic") ?? "";
  const [topicId, setTopicId] = useState(set.flashcards.some((c) => c.topicId === wanted) ? wanted : "");
  const [round, setRound] = useState(0);
  const [onlyAgain, setOnlyAgain] = useState(false);
  const { pending, error, run } = useAction();

  const generate = () =>
    void run(async () => {
      await update("flashcards");
      setOnlyAgain(false);
      setRound((r) => r + 1);
    });
  const start = (again: boolean) => {
    setOnlyAgain(again);
    setRound((r) => r + 1);
  };

  const heading = <h1 className="font-display text-5xl leading-[1.15]">Flashcards</h1>;

  if (pending) {
    return (
      <div className="mx-auto grid max-w-2xl gap-6">
        {heading}
        <Working title="Writing flashcards" detail="Mentora is turning the main ideas in your notes into cards." />
      </div>
    );
  }

  if (!set.flashcards.length) {
    return (
      <div className="mx-auto grid max-w-2xl gap-6">
        {heading}
        <p className="text-lg text-muted">
          Make a set of cards from {set.fileName}. Cards you mark “Review again” move their topic up in your plan.
        </p>
        {error && <ErrorNote error={error} />}
        <PillButton onClick={generate} className="justify-self-start">
          Make flashcards
        </PillButton>
      </div>
    );
  }

  const cards = onlyAgain ? set.flashcards.filter((c) => c.rating === "again") : set.flashcards;
  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        {heading}
        <label className="grid gap-1 font-semibold">
          Topic
          <select
            value={topicId}
            onChange={(e) => {
              setTopicId(e.target.value);
              start(false);
            }}
            className="min-h-11 max-w-full rounded-full border-2 border-line bg-surface px-4 font-normal"
          >
            <option value="">All topics</option>
            {set.lesson.topics
              .filter((t) => set.flashcards.some((c) => c.topicId === t.id))
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </select>
        </label>
      </div>
      {error && <ErrorNote error={error} />}
      <Deck key={`${round}-${topicId}`} cards={cards} topicId={topicId} onRestart={start} onGenerate={generate} />
    </div>
  );
}

function Deck({
  cards,
  topicId,
  onRestart,
  onGenerate,
}: {
  cards: Flashcard[];
  topicId: string;
  onRestart: (onlyAgain: boolean) => void;
  onGenerate: () => void;
}) {
  const { set, update } = useStudy();
  const { pending, error, run } = useAction();
  // Fixed when the round starts, so rating a card doesn't reshuffle the deck.
  const [deck] = useState(() => buildDeck(cards, topicId));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const cardButton = useRef<HTMLButtonElement>(null);
  const summary = useRef<HTMLHeadingElement>(null);

  // Rating buttons disappear after use, so keep keyboard focus on the next thing to do.
  useEffect(() => {
    if (index > 0) (cardButton.current ?? summary.current)?.focus();
  }, [index]);

  const card = set.flashcards.find((c) => c.id === deck[index]);
  const topicName = (id: string) => set.lesson.topics.find((t) => t.id === id)?.name;

  if (!card) {
    const inDeck = set.flashcards.filter((c) => deck.includes(c.id));
    const again = inDeck.filter((c) => c.rating === "again");
    const topics = [...new Set(again.map((c) => topicName(c.topicId)))];
    return (
      <section className="pop grid gap-4 rounded-[2rem] bg-sun p-7 text-ink sm:p-10">
        <h2 ref={summary} tabIndex={-1} className="font-display text-4xl leading-snug outline-none">
          {inDeck.length - again.length} of {inDeck.length} cards known
        </h2>
        <p className="text-lg">
          {again.length
            ? `Your plan now includes a flashcard review for ${topics.join(", ")}.`
            : "You marked every card in this round “Got it”."}
        </p>
        <div className="on-color flex flex-wrap items-center gap-3">
          <PillButton tone="ink" onClick={() => onRestart(again.length > 0)}>
            {again.length ? `Review ${again.length} again` : "Go through them again"}
          </PillButton>
          <button
            type="button"
            onClick={onGenerate}
            className="min-h-12 rounded-full border-2 border-ink px-5 font-semibold hover:bg-ink hover:text-cream"
          >
            Make more cards
          </button>
          <Link href={`/study/${set.id}/plan`} className="px-2 py-3 font-semibold underline underline-offset-4">
            See your plan
          </Link>
        </div>
      </section>
    );
  }

  const rate = (rating: CardRating) =>
    void run(async () => {
      await update("flashcards", sendJson("PATCH", { cardId: card.id, rating }));
      setFlipped(false);
      setIndex((i) => i + 1);
    });

  const face = "flex min-h-80 flex-col rounded-[2rem] p-7 text-left text-ink sm:p-10";
  return (
    <section aria-label="Flashcard" className="grid gap-5">
      <p className="flex justify-between gap-4 text-muted">
        <span>
          Card {index + 1} of {deck.length}
        </span>
        {card.rating === "again" && <span>Marked to review again</span>}
      </p>

      {/* A new key per card, so the next answer never shows while the card turns back. */}
      <div key={card.id} className="flip">
        <div className="flip-inner" data-flipped={flipped}>
          <button
            ref={cardButton}
            type="button"
            onClick={() => setFlipped(true)}
            inert={flipped}
            className={`${face} bg-mint`}
          >
            <span className="font-semibold">{topicName(card.topicId)}</span>
            <span className="my-auto py-6 text-2xl leading-snug font-semibold sm:text-3xl">{card.front}</span>
            <span className="font-semibold underline underline-offset-4">Show answer</span>
          </button>
          <div inert={!flipped} className={`${face} flip-back bg-cream`}>
            <div aria-live="polite" className="my-auto grid gap-5 py-2">
              {flipped && (
                <>
                  <p className="text-2xl leading-snug font-semibold">{card.back}</p>
                  {card.source && <SourceLine source={card.source} />}
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setFlipped(false)}
              className="self-start rounded font-semibold underline underline-offset-4"
            >
              Show question
            </button>
          </div>
        </div>
      </div>

      {error && <ErrorNote error={error} />}
      <div className={`grid grid-cols-2 gap-3 ${flipped ? "" : "invisible"}`}>
        <button
          type="button"
          disabled={pending}
          onClick={() => rate("again")}
          className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-coral px-4 text-lg font-semibold text-ink disabled:opacity-60"
        >
          <RotateCcw size={20} aria-hidden />
          Review again
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => rate("got")}
          className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-leaf px-4 text-lg font-semibold text-ink disabled:opacity-60"
        >
          <Check size={20} aria-hidden />
          Got it
        </button>
      </div>
    </section>
  );
}
