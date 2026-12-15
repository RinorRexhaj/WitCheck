import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createTestDb, expectPgError, type TestDb } from "@/db/test/pglite";

import {
  assertScriptAllowed,
  PRODUCTION_ACTIONS,
  projectRef,
  readDbEnvironment,
  type ScriptAction,
} from "./environment";

const ALL: ScriptAction[] = [
  "seed",
  "fake-runs",
  "replace-seed",
  "approve-all",
  "puzzles:import",
  "pilot:import",
  "pilot:exclude",
  "daily:schedule",
  "daily:set-par",
  "testers",
  "submissions:review",
  "feedback:review",
];
const FAKE: ScriptAction[] = [
  "seed",
  "fake-runs",
  "replace-seed",
  "approve-all",
];

describe("assertScriptAllowed", () => {
  it("lets development and test databases run everything", () => {
    for (const env of ["development", "test"] as const)
      expect(() => assertScriptAllowed(env, ALL, { yes: false })).not.toThrow();
  });

  it("refuses every write when the marker is missing", () => {
    for (const action of ALL)
      expect(() => assertScriptAllowed(null, [action], { yes: true })).toThrow(
        /no app_meta environment/,
      );
  });

  it("never runs fake data against production, even with --yes", () => {
    for (const action of FAKE)
      expect(() =>
        assertScriptAllowed("production", ["daily:schedule", action], {
          yes: true,
        }),
      ).toThrow(new RegExp(`Refusing: ${action}`));
  });

  it("runs the real content paths against production only with --yes", () => {
    expect([...PRODUCTION_ACTIONS].sort()).toEqual(
      ALL.filter((a) => !FAKE.includes(a)).sort(),
    );
    for (const action of PRODUCTION_ACTIONS) {
      expect(() =>
        assertScriptAllowed("production", [action], { yes: false }),
      ).toThrow(/--yes/);
      expect(() =>
        assertScriptAllowed("production", [action], { yes: true }),
      ).not.toThrow();
    }
  });
});

describe("readDbEnvironment", () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await createTestDb();
  });
  afterEach(async () => {
    await t.close();
  });

  it("reads the marker the test helper sets", async () => {
    expect(await readDbEnvironment(t.db)).toBe("test");
  });

  it("returns null without a marker", async () => {
    await t.client.exec("delete from app_meta");
    expect(await readDbEnvironment(t.db)).toBeNull();
  });

  it("only stores known environments", async () => {
    expect(
      await expectPgError(
        t.client.exec(
          "update app_meta set value = 'staging' where key = 'environment'",
        ),
      ),
    ).toBe("23514");
  });
});

describe("projectRef", () => {
  it("finds the Supabase project in direct and pooler URLs", () => {
    expect(
      projectRef(
        "postgres://postgres:x@db.abcdef123.supabase.co:5432/postgres",
      ),
    ).toBe("abcdef123");
    expect(
      projectRef(
        "postgres://postgres.abcdef123:x@aws-0-eu.pooler.supabase.com:6543/postgres",
      ),
    ).toBe("abcdef123");
    expect(
      projectRef("postgres://postgres:x@localhost:5432/witcheck"),
    ).toBeNull();
    expect(projectRef("not a url")).toBeNull();
  });
});
