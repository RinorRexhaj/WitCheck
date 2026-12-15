/**
 * Keeps your own test plays from using up a day's puzzles (owner role):
 *
 *   pnpm testers list [--day YYYY-MM-DD]     # who answered that day (default: today, UTC)
 *   pnpm testers add <player-id…> [--yes]
 *   pnpm testers remove <player-id…> [--yes]
 *
 * Play a round, find yourself in the list by time, and add that ID before
 * 00:00 UTC. A day that already ended isn't changed: its answers may be
 * public. The mark lasts as long as the browser keeps its WitCheck cookie.
 */
import { parseArgs } from "node:util";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { guardScript } from "@/db/environment";
import * as schema from "@/db/schema";
import { describeDatabase, loadLocalEnv } from "@/db/scripts/env";
import { listDayPlayers, setTesters } from "@/db/testers";
import { parsePuzzleDay, puzzleDay } from "@/lib/time";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USAGE =
  "Usage: pnpm testers list [--day YYYY-MM-DD] | add <player-id…> | remove <player-id…>";

async function main(): Promise<void> {
  loadLocalEnv();
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      day: { type: "string" },
      yes: { type: "boolean", default: false },
    },
  });
  const [command, ...given] = positionals;
  const ids = given.map((id) => id.toLowerCase());
  if (command !== "list" && command !== "add" && command !== "remove")
    throw new Error(USAGE);
  if (command === "list" ? ids.length > 0 : ids.length === 0)
    throw new Error(USAGE);
  const bad = ids.filter((id) => !UUID.test(id));
  if (bad.length) throw new Error(`Not player IDs: ${bad.join(", ")}`);
  const day =
    values.day === undefined ? puzzleDay() : parsePuzzleDay(values.day);
  if (!day) throw new Error(`--day must be YYYY-MM-DD, got ${values.day}`);

  const url = process.env.DATABASE_URL_DIRECT;
  if (!url) throw new Error("DATABASE_URL_DIRECT is not set.");
  console.log(`Testers in ${describeDatabase(url)}`);
  const client = postgres(url, {
    max: 1,
    prepare: false,
    onnotice: () => {},
    connection: { TimeZone: "UTC" },
  });
  try {
    const db = drizzle(client, { schema });
    if (command === "list") {
      const rows = await listDayPlayers(db, day);
      console.log(`${rows.length} player(s) answered on ${day}:`);
      for (const r of rows)
        console.log(
          `  ${r.id}  first answer ${r.firstAnswerAt.toISOString().slice(11, 16)} UTC  ${r.answered}/5 rounds${r.testerAt ? "  tester" : ""}`,
        );
      return;
    }
    await guardScript(db, url, ["testers"], { yes: values.yes });
    const result = await setTesters(db, ids, { tester: command === "add" });
    for (const id of result.changed)
      console.log(`  ${command === "add" ? "marked" : "unmarked"} ${id}`);
    for (const id of result.unknown) console.log(`  no player ${id}`);
    if (result.changed.length === 0) console.log("  nothing to change");
    if (result.unknown.length) process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
