/**
 * Builds one day's daily set from unused approved puzzles, then from puzzles
 * whose earlier day nobody played (at least 14 days before):
 *
 *   pnpm daily:schedule --date YYYY-MM-DD [--boss <model_id>] [--publish]
 *   pnpm daily:schedule --date YYYY-MM-DD --fake-runs 3 --publish [--replace-seed]
 *   pnpm daily:schedule --date YYYY-MM-DD --rotation-day N [--publish]
 *
 * `--rotation-day` takes the puzzles from puzzles/rotation.json
 * (`pnpm daily:rotation`). `--fake-runs` (fake boss and fake runs) and `--replace-seed` only run
 * against a development or test database; production needs `--yes`
 * (db/environment.ts).
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { guardScript, type ScriptAction } from "@/db/environment";
import { scheduleDay } from "@/db/schedule";
import * as schema from "@/db/schema";
import { describeDatabase, loadLocalEnv } from "@/db/scripts/env";
import { assertSeedAllowed } from "@/db/seed-data";
import type { Rotation } from "@/lib/rotation";
import { isWinnable } from "@/lib/scoring";
import { parsePuzzleDay, puzzleDay } from "@/lib/time";

async function main(): Promise<void> {
  loadLocalEnv();
  const { values } = parseArgs({
    options: {
      date: { type: "string" },
      boss: { type: "string" },
      "fake-runs": { type: "string" },
      "rotation-day": { type: "string" },
      publish: { type: "boolean", default: false },
      "replace-seed": { type: "boolean", default: false },
      yes: { type: "boolean", default: false },
    },
  });
  const day =
    values.date === undefined ? puzzleDay() : parsePuzzleDay(values.date);
  if (!day)
    throw new Error(`--date must be a YYYY-MM-DD date, got ${values.date}`);
  const fakeRuns =
    values["fake-runs"] === undefined ? undefined : Number(values["fake-runs"]);
  if (fakeRuns !== undefined && !(Number.isInteger(fakeRuns) && fakeRuns > 0))
    throw new Error("--fake-runs must be a positive whole number.");
  if (fakeRuns !== undefined || values["replace-seed"])
    assertSeedAllowed(process.env);
  let slugs: string[] | undefined;
  if (values["rotation-day"] !== undefined) {
    const { days } = JSON.parse(
      readFileSync("puzzles/rotation.json", "utf8"),
    ) as Rotation;
    slugs = days.find((d) => d.day === Number(values["rotation-day"]))?.rounds;
    if (!slugs)
      throw new Error(`--rotation-day must be from 1 to ${days.length}.`);
  }
  const actions: ScriptAction[] = ["daily:schedule"];
  if (fakeRuns !== undefined) actions.push("fake-runs");
  if (values["replace-seed"]) actions.push("replace-seed");

  const url = process.env.DATABASE_URL_DIRECT;
  if (!url) throw new Error("DATABASE_URL_DIRECT is not set.");
  console.log(`Scheduling ${day} in ${describeDatabase(url)}`);
  const client = postgres(url, {
    max: 1,
    prepare: false,
    onnotice: () => {},
    connection: { TimeZone: "UTC" },
  });
  try {
    const db = drizzle(client, { schema });
    await guardScript(db, url, actions, { yes: values.yes });
    const summary = await scheduleDay(db, {
      day,
      bossModelId: values.boss,
      fakeRuns,
      slugs,
      publish: values.publish,
      replaceSeed: values["replace-seed"],
    });
    console.log(
      `Turing Trap #${summary.gameNumber} on ${summary.day} vs ${summary.bossModelId}` +
        `${summary.published ? ", published" : ", not published"}.`,
    );
    for (const r of summary.rounds)
      console.log(
        `  Round ${r.round}: ${r.roundType} ${r.slug ?? ""}${r.reused ? " (reused: nobody played it before)" : ""}`,
      );
    console.log(
      summary.botPar === null
        ? "  Par: none yet (no bot results for every round)."
        : `  Par: ${summary.botPar}${summary.fakeRuns ? ` (from ${summary.fakeRuns} FAKE runs)` : ""}.`,
    );
    if (summary.botPar !== null && !isWinnable(summary.botPar))
      console.warn(
        "  Warning: nobody can win this day. A par of 6 is the highest score, and a tie goes to the boss.",
      );
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
