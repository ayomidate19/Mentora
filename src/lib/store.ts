import "server-only";
import { accessSync, constants, existsSync } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { AppError } from "./errors";
import type { Profile, StorageKind, StudySet } from "./types";

interface Store {
  kind: StorageKind;
  list(learnerId: string): Promise<StudySet[]>;
  get(learnerId: string, id: string): Promise<StudySet | null>;
  insert(set: StudySet): Promise<void>;
  /** Saves only if nobody else has saved since `set.revision`. Returns false on a conflict. */
  save(set: StudySet): Promise<boolean>;
  remove(learnerId: string, id: string): Promise<void>;
  getProfile(learnerId: string): Promise<Profile | null>;
  /** Same conflict rule as `save`. Revision 0 means the profile doesn't exist yet. */
  saveProfile(profile: Profile): Promise<boolean>;
}

/** Fills in fields that were added after a study set was saved. */
function upgrade(set: StudySet): StudySet {
  return { ...set, pageStarts: set.pageStarts ?? null, flashcards: set.flashcards ?? [], chat: set.chat ?? [] };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

// ---------- Local files: zero setup, one JSON file per study set ----------

const shared = globalThis as typeof globalThis & { mentoraWrites?: Promise<unknown> };

/** `.data/`, or the system's temporary folder on hosts whose disk is read-only, such as Vercel. */
export function localRoot(cwd = process.cwd()): { kind: "local" | "temporary"; root: string } {
  if (process.env.MENTORA_DATA_DIR) return { kind: "local", root: process.env.MENTORA_DATA_DIR };
  const root = path.join(/* turbopackIgnore: true */ cwd, ".data");
  try {
    accessSync(existsSync(root) ? root : cwd, constants.W_OK);
    return { kind: "local", root };
  } catch {
    return { kind: "temporary", root: path.join(/* turbopackIgnore: true */ tmpdir(), "mentora") };
  }
}

function localStore(): Store {
  const { kind, root } = localRoot();
  const fileFor = (learnerId: string, id: string) => {
    if (!isUuid(learnerId) || !isUuid(id)) throw new AppError("Study set not found.", 404, "not_found");
    return path.join(/* turbopackIgnore: true */ root, learnerId, `${id}.json`);
  };
  const profileFile = (learnerId: string) => {
    if (!isUuid(learnerId)) throw new AppError("Study profile not found.", 404, "not_found");
    return path.join(/* turbopackIgnore: true */ root, learnerId, "profile.json");
  };
  const readJson = async <T>(file: string): Promise<T | null> => {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  };
  const read = async (file: string) => {
    const set = await readJson<StudySet>(file);
    return set && upgrade(set);
  };
  const write = async (file: string, value: unknown) => {
    await mkdir(path.dirname(file), { recursive: true });
    const temp = `${file}.${crypto.randomUUID()}.tmp`;
    await writeFile(temp, JSON.stringify(value));
    await rename(temp, file);
  };
  // One write at a time, so the revision check and the write can't interleave.
  const locked = <T>(work: () => Promise<T>): Promise<T> => {
    const run = (shared.mentoraWrites ?? Promise.resolve()).then(work, work);
    shared.mentoraWrites = run.catch(() => undefined);
    return run;
  };

  return {
    kind,
    async list(learnerId) {
      if (!isUuid(learnerId)) return [];
      const dir = path.join(/* turbopackIgnore: true */ root, learnerId);
      const names = await readdir(dir).catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return [];
        throw error;
      });
      const sets = await Promise.all(
        names.filter((n) => n.endsWith(".json") && isUuid(n.slice(0, -5))).map((n) => read(path.join(dir, n))),
      );
      return sets
        .filter((s): s is StudySet => s !== null)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    get: async (learnerId, id) => read(fileFor(learnerId, id)),
    insert: (set) => locked(() => write(fileFor(set.learnerId, set.id), set)),
    save: (set) =>
      locked(async () => {
        const current = await read(fileFor(set.learnerId, set.id));
        if (!current || current.revision !== set.revision) return false;
        await write(fileFor(set.learnerId, set.id), { ...set, revision: set.revision + 1 });
        return true;
      }),
    getProfile: (learnerId) => readJson<Profile>(profileFile(learnerId)),
    saveProfile: (profile) =>
      locked(async () => {
        const file = profileFile(profile.learnerId);
        const current = await readJson<Profile>(file);
        if ((current?.revision ?? 0) !== profile.revision) return false;
        await write(file, { ...profile, revision: profile.revision + 1 });
        return true;
      }),
    remove: (learnerId, id) => locked(() => rm(fileFor(learnerId, id), { force: true })),
  };
}

// ---------- Supabase ----------

function supabaseStore(url: string, key: string): Store {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const table = () => db.from("study_sets");
  const profiles = () => db.from("learner_profiles");
  const check = (error: { message: string; code?: string } | null) => {
    if (!error) return;
    console.error("Supabase error:", error.message);
    // PostgREST and Postgres codes for "this table doesn't exist".
    if (error.code === "PGRST205" || error.code === "42P01") {
      throw new AppError("The database needs an update. Run supabase/schema.sql in Supabase again.", 503, "schema");
    }
    throw new AppError("We couldn't reach your saved progress. Try again in a moment.", 503, "storage");
  };
  const fromRow = (row: { data: unknown; revision: number }): StudySet =>
    upgrade({ ...(row.data as StudySet), revision: row.revision });

  return {
    kind: "supabase",
    async list(learnerId) {
      const { data, error } = await table()
        .select("data, revision")
        .eq("learner_id", learnerId)
        .order("updated_at", { ascending: false });
      check(error);
      return (data ?? []).map(fromRow);
    },
    async get(learnerId, id) {
      if (!isUuid(id)) return null;
      const { data, error } = await table()
        .select("data, revision")
        .eq("learner_id", learnerId)
        .eq("id", id)
        .maybeSingle();
      check(error);
      return data ? fromRow(data) : null;
    },
    async insert(set) {
      const { error } = await table().insert({
        id: set.id,
        learner_id: set.learnerId,
        revision: set.revision,
        updated_at: set.updatedAt,
        data: set,
      });
      check(error);
    },
    async save(set) {
      const { data, error } = await table()
        .update({ revision: set.revision + 1, updated_at: set.updatedAt, data: set })
        .eq("learner_id", set.learnerId)
        .eq("id", set.id)
        .eq("revision", set.revision)
        .select("id");
      check(error);
      return (data ?? []).length === 1;
    },
    async remove(learnerId, id) {
      const { error } = await table().delete().eq("learner_id", learnerId).eq("id", id);
      check(error);
    },
    async getProfile(learnerId) {
      const { data, error } = await profiles()
        .select("data, revision")
        .eq("learner_id", learnerId)
        .maybeSingle();
      check(error);
      return data ? { ...(data.data as Profile), revision: data.revision } : null;
    },
    async saveProfile(profile) {
      const row = { revision: profile.revision + 1, updated_at: new Date().toISOString(), data: profile };
      if (profile.revision === 0) {
        const { error } = await profiles().insert({ learner_id: profile.learnerId, ...row });
        // 23505: another request created the profile first.
        if (error?.code === "23505") return false;
        check(error);
        return true;
      }
      const { data, error } = await profiles()
        .update(row)
        .eq("learner_id", profile.learnerId)
        .eq("revision", profile.revision)
        .select("learner_id");
      check(error);
      return (data ?? []).length === 1;
    },
  };
}

export function getStore(): Store {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (SUPABASE_URL && SUPABASE_SECRET_KEY) return supabaseStore(SUPABASE_URL, SUPABASE_SECRET_KEY);
  if (SUPABASE_URL || SUPABASE_SECRET_KEY) {
    // Saving somewhere else would look fine until the work disappeared.
    throw new AppError(
      "Saving is only half set up. Set both SUPABASE_URL and SUPABASE_SECRET_KEY on the server, or neither.",
      503,
      "storage_setup",
    );
  }
  return localStore();
}

export async function requireSet(learnerId: string, id: string): Promise<StudySet> {
  const set = await getStore().get(learnerId, id);
  if (!set) throw new AppError("Study set not found.", 404, "not_found");
  return set;
}

/** Load, change, save. Re-runs the change on fresh data if another request saved first. */
export async function mutateSet(
  learnerId: string,
  id: string,
  change: (set: StudySet) => void,
): Promise<StudySet> {
  const store = getStore();
  for (let tries = 0; tries < 4; tries++) {
    const set = await requireSet(learnerId, id);
    change(set);
    set.updatedAt = new Date().toISOString();
    if (await store.save(set)) return set;
  }
  throw new AppError("Your progress changed in another tab. Reload and try again.", 409, "conflict");
}

export async function loadProfile(learnerId: string): Promise<Profile> {
  return (
    (await getStore().getProfile(learnerId)) ?? {
      learnerId,
      revision: 0,
      active: null,
      sessions: [],
      reminders: [],
    }
  );
}

export async function mutateProfile(
  learnerId: string,
  change: (profile: Profile) => void,
): Promise<Profile> {
  const store = getStore();
  for (let tries = 0; tries < 4; tries++) {
    const profile = await loadProfile(learnerId);
    change(profile);
    if (await store.saveProfile(profile)) return profile;
  }
  throw new AppError("Your progress changed in another tab. Reload and try again.", 409, "conflict");
}
