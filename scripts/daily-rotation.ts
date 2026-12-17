/**
 * Plans days from the boss's results in the database and writes
 * puzzles/rotation.json (`pnpm daily:rotation [--days 30] [--seed 1]`).
 * Only reads the database. Rejected puzzles are left out; ones still waiting
 * for review are included, so the plan can be tried at /dev/rotation before
 * they are approved. Schedule a planned day with
 * `pnpm daily:schedule --date YYYY-MM-DD --rotation-day N`.
 */
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "@/db/schema";
import { modelResults, puzzles } from "@/db/schema";
import { describeDatabase, loadLocalEnv } from "@/db/scripts/env";
import { SOLE_BOSS } from "@/lib/game";
import { planRotation, type Rotation } from "@/lib/rotation";

import { CANDIDATES_DIR, readCandidates } from "./lib/candidate-files";

const ROTATION_FILE = "puzzles/rotation.json";

async function main(): Promise<void> {
  loadLocalEnv();
  const { values } = parseArgs({
    options: {
      days: { type: "string", default: "30" },
      seed: { type: "string", default: "1" },
    },
  });
  const days = Number(values.days);
  if (!Number.isInteger(days) || days < 1)
    throw new Error("--days must be a positive whole number.");
  if (!SOLE_BOSS) throw new Error("The rotation is for one boss every day.");
  const url = process.env.DATABASE_URL_DIRECT;
  if (!url) throw new Error("DATABASE_URL_DIRECT is not set.");
  console.log(`Reading results from ${describeDatabase(url)}`);
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    const rows = await drizzle(client, { schema })
      .select({
        slug: puzzles.slug,
        runs: modelResults.runs,
        correct: modelResults.correct,
        unparseable: modelResults.unparseable,
        refused: modelResults.refused,
      })
      .from(modelResults)
      .innerJoin(puzzles, eq(puzzles.id, modelResults.puzzleId))
      .where(eq(modelResults.modelId, SOLE_BOSS.modelId));
    const results = new Map(rows.map((r) => [r.slug, r]));
    const tried = readCandidates(CANDIDATES_DIR)
      .filter((c) => c.review !== "rejected")
      .sort((a, b) => a.id.localeCompare(b.id))
      .flatMap((c) => {
        const r = results.get(c.id);
        if (!r) return [];
        return [
          {
            slug: c.id,
            roundType: c.roundType,
            correct: r.correct,
            graded: r.runs - r.unparseable - r.refused,
          },
        ];
      });
    const rotation: Rotation = {
      model: SOLE_BOSS.modelId,
      days: planRotation(tried, days, Number(values.seed)),
    };
    writeFileSync(ROTATION_FILE, `${JSON.stringify(rotation, null, 2)}\n`);
    const pars = new Map<number, number>();
    for (const { par } of rotation.days)
      pars.set(par, (pars.get(par) ?? 0) + 1);
    const summary = [...pars]
      .sort(([a], [b]) => a - b)
      .map(([par, n]) => `par ${par} on ${n}`)
      .join(", ");
    console.log(`Wrote ${days} days to ${ROTATION_FILE}: ${summary}.`);
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
