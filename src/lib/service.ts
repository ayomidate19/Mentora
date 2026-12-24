import { aiMode, generateAdaptation, generateCards, generateLesson, generateQuestions, generateReply } from "./ai";
import { AppError } from "./errors";
import type { Notes } from "./extract";
import {
  gradeQuiz,
  practiceTopics,
  starterPlan,
  syncCardSteps,
  topicsNeedingFollowUp,
  updateMastery,
} from "./learning";
import { isSampleLecture, sampleAdaptation, sampleCards, sampleLesson, sampleQuestions, sampleReply } from "./sample";
import { getStore, mutateSet, requireSet } from "./store";
import type { CardRating, Quiz, StudySet } from "./types";

// Two tabs (or an impatient double click) share one AI request instead of paying for two.
const shared = globalThis as typeof globalThis & { mentoraJobs?: Map<string, Promise<StudySet>> };
const jobs = (shared.mentoraJobs ??= new Map());

function once(key: string, work: () => Promise<StudySet>): Promise<StudySet> {
  const running = jobs.get(key);
  if (running) return running;
  const job = work().finally(() => jobs.delete(key));
  jobs.set(key, job);
  return job;
}

export async function createSet(learnerId: string, fileName: string, notes: Notes) {
  const { text: sourceText, pageStarts } = notes;
  const mode = aiMode();
  if (mode === "sample" && !isSampleLecture(sourceText)) {
    throw new AppError(
      "Mentora is in sample mode, so it can't read your own notes yet. Add AI credentials to turn that on, or try the sample lecture.",
      503,
      "needs_credentials",
    );
  }
  const lesson = mode === "sample" ? sampleLesson() : await generateLesson(sourceText);
  const now = new Date().toISOString();
  const set: StudySet = {
    id: crypto.randomUUID(),
    learnerId,
    revision: 0,
    mode,
    fileName: fileName.slice(0, 120),
    createdAt: now,
    updatedAt: now,
    sourceText,
    pageStarts,
    lesson,
    lessonRead: false,
    quizzes: [],
    mastery: {},
    followUps: [],
    plan: starterPlan(now),
    flashcards: [],
    chat: [],
  };
  await getStore().insert(set);
  return set;
}

/** Returns the open quiz if there is one. Otherwise writes the next one. */
export function ensureQuiz(learnerId: string, id: string) {
  return once(`quiz:${learnerId}:${id}`, async () => {
    const set = await requireSet(learnerId, id);
    if (set.quizzes.at(-1)?.attempt === null) return set;

    const kind: Quiz["kind"] = set.quizzes.length ? "practice" : "baseline";
    const topics = kind === "baseline" ? set.lesson.topics : practiceTopics(set);
    const questions =
      set.mode === "sample" ? sampleQuestions(topics, kind) : await generateQuestions(set, topics, kind);
    const quiz: Quiz = {
      id: crypto.randomUUID(),
      kind,
      createdAt: new Date().toISOString(),
      questions,
      attempt: null,
    };
    return mutateSet(learnerId, id, (fresh) => {
      if (fresh.quizzes.at(-1)?.attempt !== null) fresh.quizzes.push(quiz);
    });
  });
}

/** Grades and saves right away, so a later AI failure can never lose the score. */
export function submitQuiz(
  learnerId: string,
  id: string,
  quizId: string,
  answers: Record<string, number>,
) {
  return mutateSet(learnerId, id, (set) => {
    const quiz = set.quizzes.find((q) => q.id === quizId);
    if (!quiz) throw new AppError("That quiz no longer exists.", 404, "not_found");
    if (quiz.attempt) return;
    const complete = quiz.questions.every(
      (q) => Number.isInteger(answers[q.id]) && q.options[answers[q.id]] !== undefined,
    );
    if (!complete) throw new AppError("Answer every question before you finish.");
    const clean = Object.fromEntries(quiz.questions.map((q) => [q.id, answers[q.id]]));
    quiz.attempt = gradeQuiz(quiz, clean, new Date().toISOString());
    set.mastery = updateMastery(set.mastery, quiz.attempt);
    set.lessonRead = true;
    for (const step of set.plan.steps) {
      if (step.id === "baseline-quiz" || step.id === "read-lesson") step.done = true;
    }
  });
}

/** Turns the latest graded quiz into follow-up lessons and a new plan. */
export function adaptSet(learnerId: string, id: string) {
  return once(`adapt:${learnerId}:${id}`, async () => {
    const set = await requireSet(learnerId, id);
    const quiz = set.quizzes.findLast((q) => q.attempt);
    if (!quiz?.attempt) throw new AppError("Take a quiz first.");
    if (quiz.attempt.adaptedAt) return set;

    const topics = topicsNeedingFollowUp(set, quiz);
    const result =
      set.mode === "sample" ? sampleAdaptation(set, quiz, topics) : await generateAdaptation(set, quiz, topics);
    const now = new Date().toISOString();
    return mutateSet(learnerId, id, (fresh) => {
      const target = fresh.quizzes.find((q) => q.id === quiz.id);
      if (!target?.attempt || target.attempt.adaptedAt) return;
      target.attempt.adaptedAt = now;
      fresh.followUps.push(
        ...result.followUps.map((f) => ({
          ...f,
          id: crypto.randomUUID(),
          quizId: quiz.id,
          createdAt: now,
          read: false,
        })),
      );
      fresh.plan = {
        version: fresh.plan.version + 1,
        updatedAt: now,
        headline: result.headline,
        changeNote: result.changeNote,
        steps: result.steps.map((s) => ({ ...s, id: crypto.randomUUID(), done: false })),
      };
      syncCardSteps(fresh, now);
    });
  });
}

export type ProgressChange =
  | { type: "lesson-read" }
  | { type: "follow-up-read"; followUpId: string }
  | { type: "step"; stepId: string; done: boolean };

export function recordProgress(learnerId: string, id: string, change: ProgressChange) {
  return mutateSet(learnerId, id, (set) => {
    if (change.type === "lesson-read") {
      set.lessonRead = true;
      const step = set.plan.steps.find((s) => s.id === "read-lesson");
      if (step) step.done = true;
    } else if (change.type === "follow-up-read") {
      const followUp = set.followUps.find((f) => f.id === change.followUpId);
      if (!followUp) throw new AppError("That follow-up no longer exists.", 404, "not_found");
      followUp.read = true;
      const step = set.plan.steps.find((s) => s.kind === "read" && s.topicId === followUp.topicId);
      if (step) step.done = true;
    } else {
      const step = set.plan.steps.find((s) => s.id === change.stepId);
      if (!step) throw new AppError("Your plan was updated. Reload to see the new steps.", 409, "conflict");
      step.done = change.done;
    }
  });
}

const MAX_CARDS = 60;

export function addCards(learnerId: string, id: string) {
  return once(`cards:${learnerId}:${id}`, async () => {
    const set = await requireSet(learnerId, id);
    if (set.flashcards.length >= MAX_CARDS) {
      throw new AppError(`This lesson already has ${MAX_CARDS} flashcards. Review those first.`, 409, "limit");
    }
    const cards = set.mode === "sample" ? sampleCards(set) : await generateCards(set);
    if (!cards.length) {
      throw new AppError("The sample lecture has no more prewritten cards.", 409, "limit");
    }
    return mutateSet(learnerId, id, (fresh) => {
      fresh.flashcards.push(
        ...cards.map((c) => ({ ...c, id: crypto.randomUUID(), rating: null, ratedAt: null })),
      );
    });
  });
}

/** Saves the rating, then updates weak topics and the plan from it. */
export function rateCard(learnerId: string, id: string, cardId: string, rating: CardRating) {
  return mutateSet(learnerId, id, (set) => {
    const card = set.flashcards.find((c) => c.id === cardId);
    if (!card) throw new AppError("That flashcard no longer exists.", 404, "not_found");
    const now = new Date().toISOString();
    card.rating = rating;
    card.ratedAt = now;
    syncCardSteps(set, now);
  });
}

const MAX_MESSAGES = 200;

/** Saves the question and answer together, so a failed answer never leaves half a conversation. */
export async function askQuestion(learnerId: string, id: string, text: string, via: "text" | "voice") {
  const set = await requireSet(learnerId, id);
  const askedAt = new Date().toISOString();
  // Prewritten answers are only for sample lessons when there is no AI to ask.
  const useSample = set.mode === "sample" && aiMode() === "sample";
  const reply = useSample ? sampleReply(set, text) : await generateReply(set, text);
  return mutateSet(learnerId, id, (fresh) => {
    fresh.chat = [
      ...fresh.chat,
      { id: crypto.randomUUID(), role: "student" as const, text, at: askedAt, via },
      { id: crypto.randomUUID(), role: "mentora" as const, at: new Date().toISOString(), ...reply },
    ].slice(-MAX_MESSAGES);
  });
}

export const clearChat = (learnerId: string, id: string) =>
  mutateSet(learnerId, id, (set) => {
    set.chat = [];
  });
