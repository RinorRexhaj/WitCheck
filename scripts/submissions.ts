/**
 * Reviews player suggestions from `/suggest` (owner role, offline):
 *
 *   pnpm submissions list [--status new|accepted|rejected]
 *   pnpm submissions set <id> accepted|rejected [--note "…"] [--yes]
 *   pnpm submissions to-candidate <id> --id <candidate-id>
 *
 * `to-candidate` writes a pending altered-classic candidate to rewrite and
 * review like any other (`puzzles:set-review`, then `puzzles:import`).
 * Suggestions hold answers: never paste this output anywhere public.
 */
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { guardScript } from "@/db/environment";
import * as schema from "@/db/schema";
import { describeDatabase, loadLocalEnv } from "@/db/scripts/env";
import {
  creditFor,
  listSuggestions,
  setSuggestionStatus,
  suggestionToCandidate,
  type SuggestionStatus,
} from "@/db/suggestions-admin";
import { SUGGESTION_STATUSES } from "@/lib/game";

import {
  CANDIDATES_DIR,
  candidatePath,
  writeCandidate,
} from "./lib/candidate-files";

const isStatus = (value: string | undefined): value is SuggestionStatus =>
  (SUGGESTION_STATUSES as readonly string[]).includes(value ?? "");

async function main(): Promise<void> {
  loadLocalEnv();
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      status: { type: "string" },
      note: { type: "string" },
      id: { type: "string" },
      yes: { type: "boolean", default: false },
    },
  });
  const [command, target, decision] = positionals;
  const url = process.env.DATABASE_URL_DIRECT;
  if (!url) throw new Error("DATABASE_URL_DIRECT is not set.");
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  const db = drizzle(client, { schema });
  try {
    if (command === "list") {
      if (values.status !== undefined && !isStatus(values.status))
        throw new Error(`--status must be ${SUGGESTION_STATUSES.join(", ")}`);
      console.log(`Suggestions in ${describeDatabase(url)}`);
      const rows = await listSuggestions(db, values.status);
      for (const row of rows) {
        console.log(
          `\n${row.id}  ${row.status}  ${row.kind}  ${row.createdAt.toISOString().slice(0, 10)}  credit: ${creditFor(row)}  player: ${row.playerId}`,
        );
        console.log(`  ${row.prompt}`);
        row.options.forEach((label, index) =>
          console.log(
            `  ${"ABC"[index]}${"ABC"[index] === row.answerKey ? " (right)" : ""}: ${label}`,
          ),
        );
        console.log(`  Why: ${row.explanation}`);
        if (row.sourceNote) console.log(`  Source: ${row.sourceNote}`);
        if (row.reviewNote) console.log(`  Review note: ${row.reviewNote}`);
      }
      console.log(`\n${rows.length} suggestion(s).`);
    } else if (command === "set") {
      if (!target || !isStatus(decision))
        throw new Error("Usage: set <id> accepted|rejected [--note …]");
      await guardScript(db, url, ["submissions:review"], { yes: values.yes });
      const ok = await setSuggestionStatus(
        db,
        target,
        decision,
        values.note ?? null,
      );
      if (!ok) throw new Error(`No suggestion ${target}.`);
      console.log(`${target} is now ${decision}.`);
    } else if (command === "to-candidate") {
      if (!target || !values.id)
        throw new Error("Usage: to-candidate <id> --id <candidate-id>");
      const [row] = (await listSuggestions(db)).filter((r) => r.id === target);
      if (!row) throw new Error(`No suggestion ${target}.`);
      const candidate = suggestionToCandidate(row, values.id);
      const path = candidatePath(CANDIDATES_DIR, candidate);
      if (existsSync(path)) throw new Error(`${path} already exists.`);
      writeCandidate(CANDIDATES_DIR, candidate);
      console.log(
        `Wrote ${path} (pending). Rewrite it for a fresh surface, then review it with puzzles:set-review.`,
      );
    } else {
      throw new Error(
        "Commands: list, set, to-candidate (see the file header).",
      );
    }
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
