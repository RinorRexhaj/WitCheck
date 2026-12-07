/**
 * Imports puzzles/candidates into the database (`pnpm puzzles:import`).
 * Approved candidates become `approved` puzzles, pending ones `draft`.
 * Development and test databases only during the pilot.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { importCandidates } from "@/db/candidates";
import * as schema from "@/db/schema";
import { describeDatabase, loadLocalEnv } from "@/db/scripts/env";

import { CANDIDATES_DIR, readCandidates } from "./lib/candidate-files";

async function main(): Promise<void> {
  loadLocalEnv();
  const target = process.env.DATABASE_ENV;
  if (target !== "development" && target !== "test") {
    throw new Error(
      "Refusing to import: set DATABASE_ENV=development (or test).",
    );
  }
  const url = process.env.DATABASE_URL_DIRECT;
  if (!url) throw new Error("DATABASE_URL_DIRECT is not set.");

  const candidates = readCandidates(CANDIDATES_DIR);
  console.log(
    `Importing ${candidates.length} candidates into ${describeDatabase(url)}`,
  );
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    const summary = await importCandidates(
      drizzle(client, { schema }),
      candidates,
    );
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
