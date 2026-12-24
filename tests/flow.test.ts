// The whole learner journey on the real service, storage and Anthropic SDK.
// The "live" half talks to a local stand-in for the Claude API.
import { chmod, mkdtemp, readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { checkNotes, extractNotes } from "@/lib/extract";
import { quoteIsInNotes } from "@/lib/ai";
import { sampleLesson } from "@/lib/sample";
import { weakTopics } from "@/lib/learning";
import {
  adaptSet,
  addCards,
  askQuestion,
  createSet,
  ensureQuiz,
  rateCard,
  recordProgress,
  submitQuiz,
} from "@/lib/service";
import { getStore, localRoot, requireSet } from "@/lib/store";
import type { Quiz } from "@/lib/types";

const learner = "11111111-1111-4111-8111-111111111111";
const stranger = "22222222-2222-4222-8222-222222222222";
const sample = async (ext: string) =>
  new File([await readFile(`public/samples/how-memory-works.${ext}`)], `notes.${ext}`);

beforeAll(async () => {
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("SUPABASE_SECRET_KEY", "");
  vi.stubEnv("MENTORA_DATA_DIR", await mkdtemp(path.join(tmpdir(), "mentora-")));
});

const answer = (quiz: Quiz, missTopic?: string) => {
  let missed = false;
  return Object.fromEntries(
    quiz.questions.map((q) => {
      const miss = !missed && q.topicId === missTopic;
      if (miss) missed = true;
      return [q.id, miss ? (q.correctIndex + 1) % 4 : q.correctIndex];
    }),
  );
};

describe("extraction", () => {
  it("reads the same lecture from PDF and TXT", async () => {
    for (const ext of ["pdf", "txt"]) {
      const { text } = await extractNotes(await sample(ext));
      for (const t of sampleLesson().topics) expect(quoteIsInNotes(t.sourceQuote!, text)).toBe(true);
    }
  });

  it.each([
    [new File([], "a.txt"), /empty/],
    [new File(["short"], "a.txt"), /too short/],
    [new File(["x".repeat(500)], "a.docx"), /PDF or TXT/],
    [new File(["%PDF-1.7 broken"], "a.pdf"), /couldn't open/],
  ])("explains what's wrong with bad file %#", async (file, message) => {
    await expect(extractNotes(file)).rejects.toThrow(message);
  });
});

describe("notes sent by the browser", () => {
  const text = "Plants make sugar from light. ".repeat(10);

  it("accepts what extraction produces", async () => {
    const notes = await extractNotes(await sample("pdf"));
    expect(checkNotes(notes)).toEqual(notes);
  });

  it("replaces characters Postgres can't store without moving any page", () => {
    const checked = checkNotes({ text: `\u0000\ud800${text}`, pageStarts: [0, 2] });
    expect(checked).toEqual({ text: ` \ufffd${text}`, pageStarts: [0, 2] });
  });

  it.each([
    [{ text: "short", pageStarts: null }, /too short/],
    [{ text: "x".repeat(200_001), pageStarts: null }, /too long/],
    [{ text, pageStarts: [] }, /couldn't be read/],
    [{ text, pageStarts: [0, 50, 20] }, /couldn't be read/],
    [{ text, pageStarts: [0, 9999] }, /couldn't be read/],
  ])("rejects bad notes %#", (notes, message) => {
    expect(() => checkNotes(notes)).toThrow(message);
  });
});

describe("choosing where to save", () => {
  afterEach(() => void vi.stubEnv("SUPABASE_SECRET_KEY", ""));

  it("uses temporary storage, and says so, when the disk is read-only", async () => {
    const saved = process.env.MENTORA_DATA_DIR;
    vi.stubEnv("MENTORA_DATA_DIR", "");
    const dir = await mkdtemp(path.join(tmpdir(), "readonly-"));
    expect(localRoot(dir)).toEqual({ kind: "local", root: path.join(dir, ".data") });
    await chmod(dir, 0o555);
    expect(localRoot(dir)).toEqual({ kind: "temporary", root: path.join(tmpdir(), "mentora") });
    vi.stubEnv("MENTORA_DATA_DIR", saved);
  });

  it("refuses a half-finished Supabase setup", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "test-only");
    expect(() => getStore()).toThrow(/both SUPABASE_URL and SUPABASE_SECRET_KEY/);
  });
});

describe("sample mode journey", () => {
  beforeAll(() => vi.stubEnv("MENTORA_SAMPLE_MODE", "true"));

  it("goes from upload to follow-up, new plan and recovery", async () => {
    const { id } = await createSet(learner, "notes.pdf", await extractNotes(await sample("pdf")));
    await recordProgress(learner, id, { type: "lesson-read" });

    // Two simultaneous requests must produce one quiz.
    const [a] = await Promise.all([ensureQuiz(learner, id), ensureQuiz(learner, id)]);
    expect((await requireSet(learner, id)).quizzes).toHaveLength(1);
    const first = a.quizzes[0];
    await expect(submitQuiz(learner, id, first.id, {})).rejects.toThrow(/every question/);

    const graded = await submitQuiz(learner, id, first.id, answer(first, "spacing"));
    expect(graded.mastery.spacing).toBe(50);

    const adapted = await adaptSet(learner, id);
    expect(adapted.followUps.map((f) => f.topicId)).toEqual(["spacing"]);
    const missed = first.questions.find((q) => q.topicId === "spacing")!;
    expect(adapted.followUps[0].misconception).toBe(missed.options[(missed.correctIndex + 1) % 4].feedback);
    expect(adapted.plan.version).toBe(2);
    expect(adapted.plan.headline).toMatch(/spacing/);
    expect((await adaptSet(learner, id)).followUps).toHaveLength(1);

    const practice = (await ensureQuiz(learner, id)).quizzes.at(-1)!;
    expect(new Set(practice.questions.map((q) => q.topicId))).toEqual(new Set(["spacing"]));
    await submitQuiz(learner, id, practice.id, answer(practice));
    const recovered = await adaptSet(learner, id);
    expect(recovered.mastery.spacing).toBe(80);
    expect(recovered.plan.version).toBe(3);
    expect(recovered.followUps).toHaveLength(1);

    // Progress is on disk, and private to this learner.
    expect(await getStore().list(learner)).toHaveLength(1);
    await expect(requireSet(stranger, id)).rejects.toThrow(/not found/);
    await expect(requireSet(learner, "../../etc")).rejects.toThrow(/not found/);
  });

  it("feeds flashcard ratings into weak topics and the plan", async () => {
    const { id } = await createSet(learner, "notes.pdf", await extractNotes(await sample("pdf")));
    const { flashcards } = await addCards(learner, id);
    expect(flashcards).toHaveLength(8);
    expect(flashcards.every((c) => c.source?.page && c.source.section)).toBe(true);
    const card = flashcards.find((c) => c.topicId === "encoding")!;

    let set = await rateCard(learner, id, card.id, "again");
    expect(weakTopics(set).map((t) => t.id)).toEqual(["encoding"]);
    expect(set.plan.steps.at(-1)).toMatchObject({ kind: "cards", topicId: "encoding", done: false });

    // A new plan after a quiz keeps the flashcard step.
    const quiz = (await ensureQuiz(learner, id)).quizzes[0];
    await submitQuiz(learner, id, quiz.id, answer(quiz));
    set = await adaptSet(learner, id);
    expect(set.plan.steps.filter((s) => s.kind === "cards")).toHaveLength(1);

    set = await rateCard(learner, id, card.id, "got");
    expect(weakTopics(set)).toEqual([]);
    expect(set.plan.steps.find((s) => s.kind === "cards")?.done).toBe(true);
  });

  it("answers only its prewritten questions without AI", async () => {
    const { id } = await createSet(learner, "notes.pdf", await extractNotes(await sample("pdf")));
    const { chat } = await askQuestion(learner, id, "Is cramming ever useful?", "text");
    expect(chat[1].sources?.[0]).toMatchObject({ page: 1, section: "Forgetting and spacing" });
    await expect(askQuestion(learner, id, "What is a neuron?", "text")).rejects.toMatchObject({
      code: "needs_credentials",
    });
  });

  it("refuses to fake a lesson for other notes", async () => {
    await expect(createSet(learner, "mine.txt", { text: "My own notes. ".repeat(40), pageStarts: null })).rejects.toMatchObject({
      code: "needs_credentials",
    });
  });
});

describe("live mode against a stand-in API", () => {
  let server: Server;
  let respond: (body: { messages: { content: string }[] }) => { status?: number; stop?: string; json: unknown };
  const requests: Record<string, unknown>[] = [];

  beforeAll(async () => {
    server = createServer(async (req, res) => {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw);
      requests.push(body);
      const { status = 200, stop = "end_turn", json } = respond(body);
      res.writeHead(status, { "content-type": "application/json", "x-should-retry": "false" });
      res.end(
        JSON.stringify(
          status === 200
            ? {
                id: "msg_test", type: "message", role: "assistant", model: "test",
                content: [{ type: "text", text: typeof json === "string" ? json : JSON.stringify(json) }],
                stop_reason: stop, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
              }
            : { type: "error", error: { type: "error", message: "nope" } },
        ),
      );
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    vi.stubEnv("MENTORA_SAMPLE_MODE", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
    vi.stubEnv("ANTHROPIC_BASE_URL", `http://127.0.0.1:${(server.address() as { port: number }).port}`);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  beforeEach(() => void (requests.length = 0));
  afterAll(() => void server.close());

  const notes = {
    text: "Plants make sugar from light. This is called photosynthesis. ".repeat(6),
    pageStarts: null,
  };
  const lesson = {
    title: "Photosynthesis",
    summary: "s",
    topics: [
      { name: "Light", explanation: ["e"], example: "x", keyPoints: ["k"], sourceQuote: "Plants make sugar from light." },
      { name: "Sugar", explanation: ["e"], example: "x", keyPoints: ["k"], sourceQuote: "An invented quotation." },
    ],
  };
  const option = (text: string) => ({ text, feedback: `about ${text}` });
  const quiz = {
    questions: ["topic-1", "topic-1", "topic-2", "topic-2"].map((topicId, i) => ({
      topicId, prompt: `Q${i}`, correctOption: option("right"),
      wrongOptions: [option("w1"), option("w2"), option("w3")],
    })),
  };
  const adaptation = {
    followUps: [{ topicId: "topic-2", title: "t", misconception: "m", explanation: ["e"], example: "x", remember: "r" }],
    plan: { headline: "Sugar first", changeNote: "c", steps: [{ topicId: "topic-2", kind: "read", title: "Read", detail: "d", dayOffset: 0, minutes: 5 }] },
  };

  it("sends the notes to Claude and adapts to the option the student chose", async () => {
    respond = () => ({ json: lesson });
    const { id, lesson: made } = await createSet(learner, "bio.txt", notes);
    expect(made.topics.map((t) => t.sourceQuote)).toEqual(["Plants make sugar from light.", null]);
    expect(requests[0]).toMatchObject({ model: "claude-opus-5-6", fallbacks: "default" });
    expect(JSON.stringify(requests[0])).toContain("photosynthesis");

    respond = () => ({ json: quiz });
    const open = (await ensureQuiz(learner, id)).quizzes[0];
    const answers = answer(open, "topic-2");
    await submitQuiz(learner, id, open.id, answers);

    // A failed adaptation keeps the grade and can be retried.
    respond = () => ({ status: 529, json: null });
    await expect(adaptSet(learner, id)).rejects.toMatchObject({ code: "ai_busy" });
    expect((await requireSet(learner, id)).quizzes[0].attempt?.correct).toBe(3);

    respond = () => ({ json: adaptation });
    const adapted = await adaptSet(learner, id);
    const missed = open.questions.find((q) => answers[q.id] !== q.correctIndex)!;
    const prompt = (requests.at(-1)!.messages as { content: string }[])[0].content;
    expect(prompt).toContain(`"studentChose":"${missed.options[answers[missed.id]].text}"`);
    expect(adapted.plan.headline).toBe("Sugar first");
    expect(adapted.followUps).toHaveLength(1);
  });

  it("shows a chat answer only when a quote backs it up", async () => {
    respond = () => ({ json: lesson });
    const { id } = await createSet(learner, "bio.txt", notes);

    respond = () => ({ json: { kind: "answer", reply: "From light.", quotes: ["Plants make sugar from light."] } });
    const chat = (await askQuestion(learner, id, "Where does sugar come from?", "voice")).chat;
    expect(chat.map((m) => [m.role, m.via])).toEqual([["student", "voice"], ["mentora", undefined]]);
    expect(chat[1]).toMatchObject({ kind: "answer", sources: [{ quote: "Plants make sugar from light." }] });

    // Unsupported claims are retried once, then withheld. Nothing is saved.
    requests.length = 0;
    respond = () => ({ json: { kind: "answer", reply: "In 1779.", quotes: ["Discovered in the year 1779."] } });
    await expect(askQuestion(learner, id, "Who found it?", "text")).rejects.toThrow(/couldn't back up/);
    expect(requests).toHaveLength(2);
    expect((await requireSet(learner, id)).chat).toHaveLength(2);

    respond = () => ({ json: { kind: "not-in-notes", reply: "Your notes don't cover that.", quotes: [] } });
    const later = await askQuestion(learner, id, "Who found it?", "text");
    expect(later.chat.at(-1)).toMatchObject({ kind: "not-in-notes", sources: [] });
    expect(JSON.stringify(requests.at(-1))).toContain("Where does sugar come from?");
  });

  it("makes flashcards, dropping repeats and invented sources", async () => {
    respond = () => ({ json: lesson });
    const { id } = await createSet(learner, "bio.txt", notes);
    const card = (front: string, sourceQuote: string, topicId = "topic-1") => ({ topicId, front, back: "b", sourceQuote });
    respond = () => ({
      json: { cards: [card("Q1?", "Plants make sugar from light."), card("q1", "x"), card("Q2?", "Never in the notes."), card("Q3?", "x", "nope")] },
    });
    const { flashcards } = await addCards(learner, id);
    expect(flashcards.map((c) => [c.front, c.source !== null])).toEqual([["Q1?", true], ["Q2?", false]]);
  });

  it.each([
    ["refusal", { stop: "refusal", json: "" }, "ai_refused"],
    ["cut-off JSON", { stop: "max_tokens", json: '{"title": "Ph' }, "ai_invalid"],
    ["bad key", { status: 401, json: null }, "ai_auth"],
    ["rate limit", { status: 429, json: null }, "ai_busy"],
    ["server error", { status: 500, json: null }, "ai_busy"],
  ])("reports %s clearly instead of falling back to sample content", async (_name, reply, code) => {
    respond = () => reply;
    await expect(createSet(learner, "bio.txt", notes)).rejects.toMatchObject({ code });
  });
});
