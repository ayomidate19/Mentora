import type {
  Activity,
  Attempt,
  Plan,
  PublicStudySet,
  Quiz,
  SetSummary,
  StudySet,
  Topic,
  TopicToReview,
} from "./types";

export const WEAK_BELOW = 70;

/** Marks a quiz. Pure code, so the same answers always get the same grade. */
export function gradeQuiz(quiz: Quiz, answers: Record<string, number>, now: string): Attempt {
  const byTopic = new Map<string, { correct: number; total: number }>();
  let correct = 0;
  for (const q of quiz.questions) {
    const entry = byTopic.get(q.topicId) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (answers[q.id] === q.correctIndex) {
      entry.correct += 1;
      correct += 1;
    }
    byTopic.set(q.topicId, entry);
  }
  return {
    answers,
    correct,
    total: quiz.questions.length,
    topicScores: [...byTopic].map(([topicId, s]) => ({ topicId, ...s })),
    submittedAt: now,
    adaptedAt: null,
  };
}

/** Recent answers count for more than old ones, so improvement shows up quickly. */
export function updateMastery(
  previous: Record<string, number>,
  attempt: Attempt,
): Record<string, number> {
  const next = { ...previous };
  for (const { topicId, correct, total } of attempt.topicScores) {
    const latest = (correct / total) * 100;
    const before = previous[topicId];
    next[topicId] = Math.round(before === undefined ? latest : before * 0.4 + latest * 0.6);
  }
  return next;
}

type Signals = Pick<StudySet, "lesson" | "mastery" | "flashcards">;

/** Flashcards in a topic whose latest rating is "Review again". */
export function cardsToReview(set: Pick<StudySet, "flashcards">, topicId: string) {
  return set.flashcards.filter((c) => c.topicId === topicId && c.rating === "again");
}

/** A topic is weak when its quiz mastery is below 70, or a flashcard is marked "Review again". */
export function weakTopics(set: Signals): Topic[] {
  const mastery = (t: Topic) => set.mastery[t.id] ?? 100;
  return set.lesson.topics
    .filter((t) => mastery(t) < WEAK_BELOW || cardsToReview(set, t.id).length > 0)
    .sort(
      (a, b) =>
        mastery(a) - mastery(b) || cardsToReview(set, b.id).length - cardsToReview(set, a.id).length,
    );
}

/**
 * Keeps one flashcard step per topic in line with the ratings: added when a card is marked
 * "Review again", ticked off when every card in the topic is marked "Got it".
 */
export function syncCardSteps(set: StudySet, now: string) {
  const { plan } = set;
  const today = Math.max(
    0,
    Math.floor((Date.parse(now) - Date.parse(plan.updatedAt)) / 86_400_000),
  );
  for (const topic of set.lesson.topics) {
    const id = `cards-${topic.id}`;
    const count = cardsToReview(set, topic.id).length;
    const existing = plan.steps.find((s) => s.id === id);
    if (!count) {
      if (existing) existing.done = true;
      continue;
    }
    const detail = `You marked ${count} ${count === 1 ? "card" : "cards"} to review again.`;
    if (existing) {
      Object.assign(existing, { detail, done: false, dayOffset: today });
    } else {
      plan.steps.push({
        id,
        topicId: topic.id,
        kind: "cards",
        title: `Review flashcards on ${topic.name.toLowerCase()}`,
        detail,
        dayOffset: today,
        minutes: 3,
        done: false,
      });
    }
  }
}

/** Topics for the next practice quiz: the weak ones, or the two lowest when none are weak. */
export function practiceTopics(set: Signals): Topic[] {
  const weak = weakTopics(set);
  if (weak.length) return weak.slice(0, 3);
  return [...set.lesson.topics]
    .sort((a, b) => (set.mastery[a.id] ?? 0) - (set.mastery[b.id] ?? 0))
    .slice(0, 2);
}

/** Weak topics the learner slipped on in this quiz. These get a follow-up lesson. */
export function topicsNeedingFollowUp(set: StudySet, quiz: Quiz): Topic[] {
  const missed = new Set(
    quiz.attempt?.topicScores.filter((s) => s.correct < s.total).map((s) => s.topicId),
  );
  return weakTopics(set)
    .filter((t) => missed.has(t.id))
    .slice(0, 3);
}

export function starterPlan(now: string): Plan {
  return {
    version: 1,
    updatedAt: now,
    headline: "Find out what you already know",
    changeNote: "This is a starting point. It gets personal after your first quiz.",
    steps: [
      {
        id: "read-lesson",
        topicId: null,
        kind: "read",
        title: "Read the explanation",
        detail: "Go through each topic once. No need to memorize anything yet.",
        dayOffset: 0,
        minutes: 10,
        done: false,
      },
      {
        id: "baseline-quiz",
        topicId: null,
        kind: "practice",
        title: "Take the first quiz",
        detail: "Your answers show which topics need more work.",
        dayOffset: 0,
        minutes: 5,
        done: false,
      },
    ],
  };
}

export function toPublic(set: StudySet): PublicStudySet {
  const { sourceText, pageStarts, learnerId, revision, ...rest } = set;
  void pageStarts;
  void sourceText;
  void learnerId;
  void revision;
  return {
    ...rest,
    quizzes: set.quizzes.map((quiz) => ({
      ...quiz,
      questions: quiz.attempt
        ? quiz.questions
        : quiz.questions.map(({ id, topicId, prompt, options }) => ({
            id,
            topicId,
            prompt,
            options: options.map(({ text }) => ({ text })),
          })),
    })),
  };
}

function nextAction(set: StudySet): SetSummary["next"] {
  const base = `/study/${set.id}`;
  const quiz = set.quizzes.at(-1);
  if (!set.lessonRead) {
    return { label: "Continue lesson", detail: "Read the explanation of your notes", href: base };
  }
  if (!quiz?.attempt) {
    return quiz?.kind === "practice"
      ? { label: "Continue practice", detail: "Finish your practice quiz", href: `${base}/quiz` }
      : { label: "Take the quiz", detail: "See which topics need more work", href: `${base}/quiz` };
  }
  if (!quiz.attempt.adaptedAt) {
    return { label: "See results", detail: "Get your follow-up lesson", href: `${base}/quiz` };
  }
  const unread = set.followUps.findLast((f) => !f.read);
  if (unread) {
    return {
      label: "Open follow-up",
      detail: unread.title,
      href: `${base}/follow-up/${unread.id}`,
    };
  }
  const [step] = set.plan.steps.filter((s) => !s.done).sort((a, b) => a.dayOffset - b.dayOffset);
  if (step?.kind === "cards") {
    return { label: "Review flashcards", detail: step.title, href: `${base}/flashcards?topic=${step.topicId}` };
  }
  if (step) return { label: "Open your plan", detail: step.title, href: `${base}/plan` };
  return { label: "Practice again", detail: "Your plan is complete", href: `${base}/quiz` };
}

export function summarize(set: StudySet): SetSummary {
  const scores = Object.values(set.mastery);
  const averageMastery = scores.length
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    : null;
  const done = set.plan.steps.filter((s) => s.done).length;
  return {
    id: set.id,
    title: set.lesson.title,
    fileName: set.fileName,
    mode: set.mode,
    updatedAt: set.updatedAt,
    topicCount: set.lesson.topics.length,
    averageMastery,
    topics: set.lesson.topics.map(({ id, name }) => ({ id, name })),
    weakTopics: weakTopics(set).map((t) => t.name),
    progress: set.plan.steps.length ? Math.round((done / set.plan.steps.length) * 100) : 0,
    next: nextAction(set),
    activity: [
      set.createdAt,
      set.updatedAt,
      ...set.quizzes.flatMap((q) => (q.attempt ? [q.attempt.submittedAt] : [])),
      ...set.flashcards.flatMap((c) => (c.ratedAt ? [c.ratedAt] : [])),
      ...set.chat.map((m) => m.at),
    ],
  };
}

export function topicsToReview(set: StudySet): TopicToReview[] {
  return weakTopics(set).map((t) => ({
    setId: set.id,
    setTitle: set.lesson.title,
    topicId: t.id,
    name: t.name,
    mastery: set.mastery[t.id] ?? null,
    cardsToReview: cardsToReview(set, t.id).length,
  }));
}

/** Real events from one lesson, newest last. Card reviews and questions are grouped by day. */
export function setActivity(set: StudySet): Activity[] {
  const base = `/study/${set.id}`;
  const title = set.lesson.title;
  const daily = (times: string[]) => {
    const days = new Map<string, { at: string; count: number }>();
    for (const at of [...times].sort()) {
      const day = at.slice(0, 10);
      days.set(day, { at, count: (days.get(day)?.count ?? 0) + 1 });
    }
    return [...days.values()];
  };
  return [
    { at: set.createdAt, type: "upload", text: `Added ${title}`, href: base },
    ...set.quizzes.flatMap((q): Activity[] =>
      q.attempt
        ? [
            {
              at: q.attempt.submittedAt,
              type: "quiz",
              text: `Scored ${q.attempt.correct} of ${q.attempt.total} on ${title}`,
              href: `${base}/quiz`,
            },
          ]
        : [],
    ),
    ...daily(set.flashcards.flatMap((c) => (c.ratedAt ? [c.ratedAt] : []))).map(
      ({ at, count }): Activity => ({
        at,
        type: "cards",
        text: `Reviewed ${count} ${count === 1 ? "flashcard" : "flashcards"} on ${title}`,
        href: `${base}/flashcards`,
      }),
    ),
    ...daily(set.chat.filter((m) => m.role === "student").map((m) => m.at)).map(
      ({ at, count }): Activity => ({
        at,
        type: "chat",
        text: `Asked ${count} ${count === 1 ? "question" : "questions"} about ${title}`,
        href: `${base}/chat`,
      }),
    ),
  ];
}
