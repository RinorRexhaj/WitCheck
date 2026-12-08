import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import * as schema from "../schema";
import type { Database } from "../types";

const migrationsFolder = fileURLToPath(
  new URL("../migrations", import.meta.url),
);

export type TestDb = {
  db: Database;
  client: PGlite;
  close: () => Promise<void>;
};

/** A fresh in-process Postgres with every migration applied, marked `test`. */
export async function createTestDb(): Promise<TestDb> {
  const client = new PGlite();
  await client.exec("SET TIME ZONE 'UTC'");
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  // Test databases are marked as such, like CI's (db/environment.ts).
  await client.exec(
    "insert into app_meta (key, value) values ('environment', 'test')",
  );
  return { db, client, close: () => client.close() };
}

/** The Postgres SQLSTATE of a failed query, unwrapping Drizzle's error. */
export function pgErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth += 1) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string") return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

/** Runs `query` and returns the SQLSTATE it fails with (fails the test if it succeeds). */
export async function expectPgError(
  query: PromiseLike<unknown>,
): Promise<string> {
  try {
    await query;
  } catch (error) {
    const code = pgErrorCode(error);
    if (!code) throw error;
    return code;
  }
  throw new Error("expected the query to fail");
}
