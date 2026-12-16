/**
 * Sets a scheduled day's par from the boss's imported results, records the
 * result of anyone who already finished, and optionally publishes the day:
 *
 *   pnpm daily:set-par --date YYYY-MM-DD [--publish]
 *
 * A par is set once and never changes (db/par.ts, migration 0007).
 */
import { parseArgs } from "node:util";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { guardScript } from "@/db/environment";
import { setPar } from "@/db/par";
import * as schema from "@/db/schema";
import { describeDatabase, loadLocalEnv } from "@/db/scripts/env";
import { isWinnable } from "@/lib/scoring";
import { parsePuzzleDay } from "@/lib/time";

async function main(): Promise<void> {
  loadLocalEnv();
  const { values } = parseArgs({
    options: {
      date: { type: "string" },
      publish: { type: "boolean", default: false },
      yes: { type: "boolean", default: false },
    },
  });
  const day = values.date ? parsePuzzleDay(values.date) : null;
  if (!day)
    throw new Error(`--date must be a YYYY-MM-DD date, got ${values.date}`);

  const url = process.env.DATABASE_URL_DIRECT;
  if (!url) throw new Error("DATABASE_URL_DIRECT is not set.");
  console.log(`Setting the par for ${day} in ${describeDatabase(url)}`);
  const client = postgres(url, {
    max: 1,
    prepare: false,
    onnotice: () => {},
    connection: { TimeZone: "UTC" },
  });
  try {
    const db = drizzle(client, { schema });
    await guardScript(db, url, ["daily:set-par"], { yes: values.yes });
    const summary = await setPar(db, day, {
      publish: values.publish,
    });
    console.log(
      `Par ${summary.par} ${summary.parSet ? "set" : "was already set"}; ` +
        `${summary.published ? "published" : "not published"}; ` +
        `${summary.backfilled} waiting result(s) recorded.`,
    );
    if (!isWinnable(summary.par))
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
