import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { splitForSpeech } from "@/components/voice";
import { extractNotes } from "@/lib/extract";
import { currentProfile, forgetSet, updateProfile } from "@/lib/profile";
import { createSet } from "@/lib/service";
import { locate } from "@/lib/sources";
import { getStore, requireSet } from "@/lib/store";

const learner = "33333333-3333-4333-8333-333333333333";
const minutes = (n: number) => vi.setSystemTime(Date.now() + n * 60_000);
let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "mentora-"));
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("MENTORA_SAMPLE_MODE", "true");
  vi.stubEnv("MENTORA_DATA_DIR", dir);
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-03-02T10:00:00Z") });
});
afterEach(() => vi.useRealTimers());

const start = () => updateProfile(learner, { type: "session-start", goal: " Encoding ", minutes: 15, setId: null });
const makeSet = async () =>
  createSet(learner, "n.txt", await extractNotes(new File([await readFile("public/samples/how-memory-works.txt")], "n.txt")));

describe("study sessions", () => {
  it("doesn't count paused time, and allows one session at a time", async () => {
    await start();
    await expect(start()).rejects.toThrow(/already running/);
    minutes(5);
    await updateProfile(learner, { type: "session-pause" });
    minutes(60);
    const { active } = await updateProfile(learner, { type: "session-resume" });
    expect(active).toMatchObject({ goal: "Encoding", remainingMs: 10 * 60_000, running: true });
  });

  it("saves a finished session even if the app was closed", async () => {
    await start();
    minutes(200);
    const { active, sessions } = await currentProfile(learner);
    expect(active).toBeNull();
    expect(sessions).toMatchObject([{ minutes: 15, completed: true, endedAt: "2026-03-02T10:15:00.000Z" }]);
    expect((await currentProfile(learner)).sessions).toHaveLength(1);
  });

  it("saves an early finish as not completed, and nothing under a minute", async () => {
    await start();
    expect((await updateProfile(learner, { type: "session-end" })).sessions).toEqual([]);
    await start();
    minutes(4.5);
    const { sessions } = await updateProfile(learner, { type: "session-end" });
    expect(sessions).toMatchObject([{ minutes: 4, plannedMinutes: 15, completed: false }]);
  });
});

describe("reminders", () => {
  it("adds, moves and removes them, and forgets those of a deleted lesson", async () => {
    const { id } = await makeSet();
    const add = (dueAt: string, topicId = "spacing") =>
      updateProfile(learner, { type: "reminder-add", setId: id, topicId, dueAt });
    await expect(add("2026-03-01T10:00:00Z")).rejects.toThrow(/future/);
    await expect(add("not a date")).rejects.toThrow(/future/);
    await expect(add("2026-03-03T10:00:00Z", "nope")).rejects.toThrow(/topic/);

    const [reminder] = (await add("2026-03-03T10:00:00Z")).reminders;
    expect(reminder.topicName).toBe("Forgetting and spacing");
    const moved = await updateProfile(learner, { type: "reminder-move", id: reminder.id, dueAt: "2026-03-05T10:00:00Z" });
    expect(moved.reminders[0].dueAt).toBe("2026-03-05T10:00:00.000Z");
    await forgetSet(learner, id);
    expect((await currentProfile(learner)).reminders).toEqual([]);
  });
});

describe("storage", () => {
  it("opens lessons saved before flashcards and chat existed, and never lists the profile as one", async () => {
    const { id } = await makeSet();
    await start();
    const old = JSON.parse(await readFile(path.join(dir, learner, `${id}.json`), "utf8"));
    for (const key of ["flashcards", "chat", "pageStarts"]) delete old[key];
    await mkdir(path.join(dir, learner), { recursive: true });
    await writeFile(path.join(dir, learner, `${id}.json`), JSON.stringify(old));
    expect(await requireSet(learner, id)).toMatchObject({ flashcards: [], chat: [], pageStarts: null });
    expect(await getStore().list(learner)).toHaveLength(1);
  });
});

describe("finding sources", () => {
  it("gives the page and section, even when a quote wraps across lines", async () => {
    const notes = await extractNotes(new File([await readFile("public/samples/how-memory-works.pdf")], "n.pdf"));
    const find = (quote: string) => locate(quote, { sourceText: notes.text, pageStarts: notes.pageStarts });
    expect(find("A chunk is a group of items that you treat as one unit.")).toMatchObject({ page: 1, section: "Working memory" });
    expect(find("Trying to recall something strengthens the memory, even when the attempt is difficult.")).toMatchObject({
      page: 2,
      section: "Retrieval practice",
    });
    expect(find("The hippocampus stores memories for life.")).toBeNull();
  });
});

describe("reading aloud", () => {
  it("splits long answers without losing words", () => {
    const text = "One short sentence. " + "A much longer sentence that keeps going for a while, to be sure. ".repeat(5) + "No full stop";
    const parts = splitForSpeech(text);
    expect(parts.length).toBeGreaterThan(2);
    expect(parts.join(" ")).toBe(text.replace(/\s+/g, " ").trim());
  });
});
