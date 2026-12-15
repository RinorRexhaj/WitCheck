/**
 * Seeds one fake daily set (`pnpm db:seed [-- --day YYYY-MM-DD]`). Defaults to
 * today in UTC. A past day also gets one fake answer: the archive only lists
 * days someone played. Refuses unless the database's app_meta environment is
 * development or test (db/environment.ts).
 */
import { parseArgs } from "node:util";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { parsePuzzleDay, puzzleDay } from "@/lib/time";

import { guardScript } from "./environment";
import * as schema from "./schema";
import { assertSeedAllowed, seedDay } from "./seed-data";
import { describeDatabase, loadLocalEnv } from "./scripts/env";

async function main(): Promise<void> {
  loadLocalEnv();
  assertSeedAllowed(process.env);

  const { values } = parseArgs({
    options: { day: { type: "string" }, yes: { type: "boolean" } },
  });
  const day =
    values.day === undefined ? puzzleDay() : parsePuzzleDay(values.day);
  if (!day)
    throw new Error(`--day must be a YYYY-MM-DD date, got ${values.day}`);

  const url = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL_DIRECT is not set. Copy .env.example to .env.local and fill it in.",
    );
  }

  console.log(`Seeding fake data for ${day} into ${describeDatabase(url)}`);
  const client = postgres(url, {
    max: 1,
    prepare: false,
    onnotice: () => {},
    connection: { TimeZone: "UTC" },
  });
  try {
    const db = drizzle(client, { schema });
    await guardScript(db, url, ["seed"]);
    const summary = await seedDay(db, day, new Date(), day < puzzleDay());
    console.log(
      `Seeded daily set #${summary.gameNumber} for ${summary.day}: ${summary.puzzles} puzzles, ${summary.runs} model runs.`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
