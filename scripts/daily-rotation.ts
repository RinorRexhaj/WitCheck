/**
 * Plans days from the boss's results in the database and writes
 * puzzles/rotation.json (`pnpm daily:rotation [--days 30] [--seed 1]`).
 * Only reads the database. Rejected puzzles are left out, and so are ones this
 * database has used or playtested (`--include-used` keeps those, for a plan
 * to try, not to schedule); ones still waiting
 * for review are included, so the plan can be tried at /dev/rotation before
 * they are approved. Schedule a planned day with
 * `pnpm daily:schedule --date YYYY-MM-DD --rotation-day N`.
 */
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { loadRotationPuzzles } from "@/db/rotation";
import * as schema from "@/db/schema";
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
      "include-used": { type: "boolean", default: false },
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
    const rejected = new Set(
      readCandidates(CANDIDATES_DIR)
        .filter((c) => c.review === "rejected")
        .map((c) => c.id),
    );
    const tried = (
      await loadRotationPuzzles(
        drizzle(client, { schema }),
        SOLE_BOSS.modelId,
        values["include-used"],
      )
    ).filter((p) => !rejected.has(p.slug));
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
