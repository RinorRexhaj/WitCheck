import { eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  expectTypeOf,
  it,
} from "vitest";

import { dailySets } from "@/db/schema";
import {
  SEED_RAW_RESPONSE_SENTINEL,
  SEED_SOURCE_NOTE,
  seedDay,
} from "@/db/seed-data";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import {
  FORBIDDEN_PUBLIC_KEYS,
  publicDailySetSchema,
  type ForbiddenPublicKey,
  type PublicDailySet,
} from "@/lib/contracts/daily";
import { parsePuzzleDay } from "@/lib/time";

import { getPublicDailySet, loadDayHeader, toPublicDailySet } from "./daily";

/**
 * Named keys of T, without index signatures. An index signature (such as
 * `assets: Record<string, unknown>`) would add `string` to the key union,
 * which absorbs every literal key and hides a forbidden field.
 */
type NamedKeys<T> = keyof {
  [
    K in keyof T as string extends K ? never : number extends K ? never : K
  ]: T[K];
} &
  string;

/** Every named property in T, at any depth (through arrays and objects). */
type DeepKeys<T> = T extends readonly (infer U)[]
  ? DeepKeys<U>
  : T extends object
    ? { [K in NamedKeys<T>]: K | DeepKeys<T[K]> }[NamedKeys<T>]
    : never;

// Self-check: the helper must see named keys next to an index signature.
expectTypeOf<
  DeepKeys<{ a: { answerKey: string }; assets: Record<string, unknown> }>
>().toEqualTypeOf<"a" | "answerKey" | "assets">();

const DAY = parsePuzzleDay("2026-12-07")!;
const NOON = new Date("2026-12-07T12:00:00.000Z");

/** Every key in a JSON value, at any depth. */
function allKeys(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(allKeys);
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, inner]) => [
      key,
      ...allKeys(inner),
    ]);
  }
  return [];
}

describe("the public daily payload type", () => {
  it("cannot contain answer keys or bot data at any depth", () => {
    // Fails `pnpm typecheck` if any forbidden field is added to the type.
    expectTypeOf<
      Extract<DeepKeys<PublicDailySet>, ForbiddenPublicKey>
    >().toEqualTypeOf<never>();
  });
});

describe("getPublicDailySet", () => {
  let t: TestDb;

  beforeAll(async () => {
    t = await createTestDb();
    await seedDay(t.db, DAY, new Date("2026-12-06T00:00:00.000Z"));
  });

  afterAll(async () => {
    await t.close();
  });

  it("returns five rounds with prompts and options only", async () => {
    const set = await getPublicDailySet(t.db, DAY, NOON);
    expect(set?.rounds).toHaveLength(5);
    expect(set?.boss.displayName).toBe("[FAKE BOSS]");
    for (const round of set!.rounds) {
      expect(round.options).toHaveLength(3);
      expect(Object.keys(round).sort()).toEqual([
        "assets",
        "options",
        "prompt",
        "round",
        "roundType",
      ]);
    }
  });

  it("leaks no answer keys, grades, par or raw responses", async () => {
    const set = await getPublicDailySet(t.db, DAY, NOON);
    const forbidden = new Set<string>(FORBIDDEN_PUBLIC_KEYS);
    expect(allKeys(set).filter((key) => forbidden.has(key))).toEqual([]);
    const json = JSON.stringify(set);
    expect(json).not.toContain(SEED_RAW_RESPONSE_SENTINEL);
    expect(json).not.toContain(SEED_SOURCE_NOTE);
  });

  it("returns null for a day without a set", async () => {
    expect(
      await getPublicDailySet(t.db, parsePuzzleDay("2026-12-08")!, NOON),
    ).toBeNull();
  });

  it("returns null until the set is published", async () => {
    await t.db
      .update(dailySets)
      .set({ publishedAt: new Date("2026-12-07T18:00:00.000Z") })
      .where(eq(dailySets.puzzleDay, DAY));
    expect(await getPublicDailySet(t.db, DAY, NOON)).toBeNull();
    await t.db
      .update(dailySets)
      .set({ publishedAt: null })
      .where(eq(dailySets.puzzleDay, DAY));
    expect(await getPublicDailySet(t.db, DAY, NOON)).toBeNull();
  });

  it("gives the day's number and boss, no puzzles, only once it is published", async () => {
    const publish = (at: Date | null) =>
      t.db
        .update(dailySets)
        .set({ publishedAt: at })
        .where(eq(dailySets.puzzleDay, DAY));
    await publish(null);
    expect(await loadDayHeader(t.db, DAY, NOON)).toBeNull();
    await publish(new Date("2999-01-01T00:00:00.000Z"));
    expect(await loadDayHeader(t.db, DAY, NOON)).toBeNull();
    await publish(new Date("2026-12-06T00:00:00.000Z"));
    const { rounds, ...header } = (await getPublicDailySet(t.db, DAY, NOON))!;
    expect(rounds).toHaveLength(5);
    expect(await loadDayHeader(t.db, DAY, NOON)).toEqual(header);
  });
});

describe("toPublicDailySet", () => {
  const set = {
    day: "2026-12-07",
    gameNumber: 1,
    modelId: "m",
    displayName: "M",
    provider: "p",
    tier: "flagship" as const,
  };
  const rounds = [1, 2, 3, 4, 5].map((round) => ({
    round,
    roundType: "physics" as const,
    prompt: "p",
    options: [
      { key: "A", label: "a" },
      { key: "B", label: "b" },
    ],
    assets: {
      kind: "svg" as const,
      svg: '<svg xmlns="http://www.w3.org/2000/svg"/>',
      alt: "diagram",
    },
  }));

  it("drops extra fields smuggled in on options", () => {
    const sneaky = rounds.map((r) => ({
      ...r,
      options: r.options.map((o) => ({ ...o, isCorrect: true })),
    }));
    const result = toPublicDailySet(set, sneaky);
    expect(allKeys(result)).not.toContain("isCorrect");
  });

  it("the strict schema rejects any extra field", () => {
    const valid = toPublicDailySet(set, rounds);
    expect(() => publicDailySetSchema.parse({ ...valid, botPar: 2 })).toThrow();
    expect(() =>
      publicDailySetSchema.parse({
        ...valid,
        rounds: valid.rounds.map((r) => ({ ...r, answerKey: "A" })),
      }),
    ).toThrow();
  });
});
