/**
 * Imports puzzles/candidates into the database (`pnpm puzzles:import`).
 * Approved candidates become `approved` puzzles, pending ones `draft`.
 * Production needs `--yes`; `--approve-all` never runs there
 * (db/environment.ts).
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { importCandidates } from "@/db/candidates";
import { guardScript, type ScriptAction } from "@/db/environment";
import * as schema from "@/db/schema";
import { describeDatabase, loadLocalEnv } from "@/db/scripts/env";

import { CANDIDATES_DIR, readCandidates } from "./lib/candidate-files";

async function main(): Promise<void> {
  loadLocalEnv();
  const url = process.env.DATABASE_URL_DIRECT;
  if (!url) throw new Error("DATABASE_URL_DIRECT is not set.");

  // Test databases (CI) and the dev database can import every pending
  // candidate as approved, so the playtest has puzzles to try before review.
  // Candidate files keep their review status: a plain `pnpm puzzles:import`
  // afterwards puts the database back in line with the real decisions.
  const approveAll = process.argv.includes("--approve-all");
  const actions: ScriptAction[] = ["puzzles:import"];
  if (approveAll) actions.push("approve-all");
  if (approveAll) {
    console.warn(
      "Warning: importing unreviewed candidates as approved. Run `pnpm puzzles:import` without --approve-all to restore the real review status.",
    );
  }
  const candidates = readCandidates(CANDIDATES_DIR).map((c) =>
    approveAll && c.review === "pending"
      ? { ...c, review: "approved" as const }
      : c,
  );
  console.log(
    `Importing ${candidates.length} candidates into ${describeDatabase(url)}`,
  );
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    const db = drizzle(client, { schema });
    const environment = await guardScript(db, url, actions);
    const summary = await importCandidates(db, candidates, {
      strictSubmissions: environment === "production",
      warn: (message) => console.warn(`Warning: ${message}`),
    });
    console.log(
      `Imported ${summary.imported}; skipped ${summary.skippedRejected} rejected and ${summary.unchangedLocked} already published.`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
