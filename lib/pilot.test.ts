import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { importCandidates } from "@/db/candidates";
import {
  pilotResponses,
  pilotSessionPuzzles,
  pilotSessions,
  puzzles,
} from "@/db/schema";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { FORBIDDEN_PUBLIC_KEYS } from "@/lib/contracts/daily";

import { readCandidates } from "../scripts/lib/candidate-files";

import {
  PILOT_MAX_MS,
  PILOT_PER_TYPE,
  createPilotSession,
  pilotState,
  recordPilotAnswer,
} from "./pilot";

let t: TestDb;

beforeEach(async () => {
  t = await createTestDb();
  const candidates = readCandidates("puzzles/candidates")
    // Some of the visual ones are enough: each is drawn on import.
    .filter((c) => c.roundType !== "visual" || c.generator!.seed > 8)
    .map((c) => ({ ...c, review: "approved" as const }));
  await importCandidates(t.db, candidates);
});

afterEach(async () => {
  await t.close();
});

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

async function answerKeyOf(puzzleId: string): Promise<string> {
  const [row] = await t.db
    .select({ key: puzzles.answerKey })
    .from(puzzles)
    .where(eq(puzzles.id, puzzleId));
  return row!.key;
}

describe("pilot sessions", () => {
  it("pick a balanced set of approved puzzles", async () => {
    const id = await createPilotSession(t.db, null);
    const state = await pilotState(t.db, id!);
    expect(state.status).toBe("playing");
    if (state.status !== "playing") return;
    expect(state.total).toBe(5 * PILOT_PER_TYPE);
    expect(state.position).toBe(1);
  });

  it("return nothing when no puzzle is approved", async () => {
    await t.db.update(puzzles).set({ status: "draft" });
    expect(await createPilotSession(t.db, null)).toBeNull();
  });

  it("never include the answer in what the page receives", async () => {
    const id = await createPilotSession(t.db, null);
    const state = await pilotState(t.db, id!);
    const forbidden = new Set<string>(FORBIDDEN_PUBLIC_KEYS);
    expect(allKeys(state).filter((key) => forbidden.has(key))).toEqual([]);
  });

  it("record one answer per puzzle and finish with only a total score", async () => {
    const id = (await createPilotSession(t.db, null))!;
    let correct = 0;
    for (let i = 0; i < 5 * PILOT_PER_TYPE; i += 1) {
      const state = await pilotState(t.db, id);
      if (state.status !== "playing") throw new Error("expected playing");
      const key = await answerKeyOf(state.puzzle.id);
      const choice =
        i % 2 === 0
          ? key
          : state.puzzle.options.find((o) => o.key !== key)!.key;
      if (choice === key) correct += 1;
      expect(
        await recordPilotAnswer(t.db, {
          sessionId: id,
          puzzleId: state.puzzle.id,
          choice,
          ms: 4_000,
        }),
      ).toBe("recorded");
      expect(
        await recordPilotAnswer(t.db, {
          sessionId: id,
          puzzleId: state.puzzle.id,
          choice,
          ms: 1,
        }),
      ).toBe("already_answered");
    }
    const finished = await pilotState(t.db, id);
    expect(finished).toEqual({ status: "finished", total: 25, correct });
    expect(Object.keys(finished).sort()).toEqual([
      "correct",
      "status",
      "total",
    ]);
    const [session] = await t.db
      .select()
      .from(pilotSessions)
      .where(eq(pilotSessions.id, id));
    expect(session?.finishedAt).not.toBeNull();
  });

  it("reject answers for puzzles outside the session, bad choices and unknown sessions", async () => {
    const id = (await createPilotSession(t.db, null))!;
    const state = await pilotState(t.db, id);
    if (state.status !== "playing") throw new Error("expected playing");
    const inSession = new Set(
      (
        await t.db
          .select({ id: pilotSessionPuzzles.puzzleId })
          .from(pilotSessionPuzzles)
          .where(eq(pilotSessionPuzzles.sessionId, id))
      ).map((row) => row.id),
    );
    const outside = (await t.db.select({ id: puzzles.id }).from(puzzles)).find(
      (p) => !inSession.has(p.id),
    );
    expect(
      await recordPilotAnswer(t.db, {
        sessionId: id,
        puzzleId: state.puzzle.id,
        choice: "D",
        ms: 1,
      }),
    ).toBe("invalid_choice");
    expect(
      await recordPilotAnswer(t.db, {
        sessionId: id,
        puzzleId: outside!.id,
        choice: "A",
        ms: 1,
      }),
    ).toBe("not_in_session");
    expect(
      await recordPilotAnswer(t.db, {
        sessionId: "00000000-0000-4000-8000-000000000000",
        puzzleId: state.puzzle.id,
        choice: "A",
        ms: 1,
      }),
    ).toBe("not_found");
  });

  it("cap the stored time", async () => {
    const id = (await createPilotSession(t.db, null))!;
    const state = await pilotState(t.db, id);
    if (state.status !== "playing") throw new Error("expected playing");
    await recordPilotAnswer(t.db, {
      sessionId: id,
      puzzleId: state.puzzle.id,
      choice: "A",
      ms: 99_999_999,
    });
    const [row] = await t.db.select().from(pilotResponses);
    expect(row?.ms).toBe(PILOT_MAX_MS);
  });
});
