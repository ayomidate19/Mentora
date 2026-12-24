import { describe, expect, it } from "vitest";
import { buildQuestions, quoteIsInNotes } from "@/lib/ai";
import { gradeQuiz, practiceTopics, toPublic, topicsNeedingFollowUp, updateMastery } from "@/lib/learning";
import { sampleLesson, sampleQuestions } from "@/lib/sample";
import type { Quiz, StudySet } from "@/lib/types";

const now = "2026-01-01T00:00:00.000Z";
const lesson = sampleLesson();
const quiz: Quiz = {
  id: "q",
  kind: "baseline",
  createdAt: now,
  questions: sampleQuestions(lesson.topics, "baseline"),
  attempt: null,
};
const allRight = Object.fromEntries(quiz.questions.map((q) => [q.id, q.correctIndex]));

describe("grading and mastery", () => {
  it("scores each topic and flags only the missed one", () => {
    const miss = quiz.questions.find((q) => q.topicId === "spacing")!;
    const attempt = gradeQuiz(quiz, { ...allRight, [miss.id]: (miss.correctIndex + 1) % 4 }, now);
    expect(attempt.correct).toBe(7);
    const mastery = updateMastery({}, attempt);
    expect(mastery).toMatchObject({ spacing: 50, encoding: 100 });
    const set = { lesson, mastery, flashcards: [] } as unknown as StudySet;
    expect(topicsNeedingFollowUp(set, { ...quiz, attempt }).map((t) => t.id)).toEqual(["spacing"]);
    expect(practiceTopics(set).map((t) => t.id)).toEqual(["spacing"]);
  });

  it("lets a good retry lift a weak topic", () => {
    const attempt = { topicScores: [{ topicId: "spacing", correct: 2, total: 2 }] } as never;
    expect(updateMastery({ spacing: 50 }, attempt).spacing).toBe(80);
  });
});

describe("toPublic", () => {
  it("hides answers, notes and the learner id until the quiz is graded", () => {
    const base = { lesson, mastery: {}, quizzes: [quiz], sourceText: "SECRET", learnerId: "L", revision: 0 } as unknown as StudySet;
    const open = JSON.stringify(toPublic(base));
    expect(open).not.toMatch(/correctIndex|feedback|SECRET|learnerId/);
    const graded = { ...base, quizzes: [{ ...quiz, attempt: gradeQuiz(quiz, allRight, now) }] };
    expect(JSON.stringify(toPublic(graded))).toContain("correctIndex");
  });
});

describe("checks on AI output", () => {
  const option = (text: string) => ({ text, feedback: "f" });
  const raw = (over = {}) => ({
    topicId: "spacing",
    prompt: "p",
    correctOption: option("right"),
    wrongOptions: [option("a"), option("b"), option("c")],
    ...over,
  });
  const topic = lesson.topics.filter((t) => t.id === "spacing");

  it("keeps the correct answer correct after shuffling", () => {
    for (let i = 0; i < 20; i++) {
      const [q] = buildQuestions([raw()], topic)!;
      expect(q.options[q.correctIndex].text).toBe("right");
    }
  });

  it("rejects duplicate options, wrong counts and unknown topics", () => {
    expect(buildQuestions([raw({ correctOption: option("A.") })], topic)).toBeNull();
    expect(buildQuestions([raw({ wrongOptions: [option("a")] })], topic)).toBeNull();
    expect(buildQuestions([raw({ topicId: "nope" })], topic)).toBeNull();
  });

  it("only accepts quotes that appear in the notes", () => {
    expect(quoteIsInNotes("the mitochondria is the\npowerhouse", "The mitochondria is the powerhouse.")).toBe(true);
    expect(quoteIsInNotes("Something the lecture never said", "The mitochondria.")).toBe(false);
  });
});
