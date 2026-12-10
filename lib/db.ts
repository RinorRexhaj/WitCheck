import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "@/db/schema";
import type { Database } from "@/db/types";
import { serverEnv } from "@/lib/env";

const globalForDb = globalThis as typeof globalThis & {
  __witcheckDb?: Database;
};

/** The database user of a connection string (Supabase pooler: `role.project`). */
export function databaseUser(url: string): string | null {
  try {
    return decodeURIComponent(new URL(url).username).split(".")[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * In production the app connects as witcheck_app (docs/LAUNCH.md) and refuses
 * any other role, unless `ALLOW_OWNER_DB=1` says it is deliberate (a local
 * production build against a scratch database). Security review L6.
 */
export function assertAppRole(
  url: string,
  env: Record<string, string | undefined>,
): void {
  if (env.NODE_ENV !== "production") return;
  const user = databaseUser(url);
  if (user === "witcheck_app") return;
  const message = `DATABASE_URL connects as "${user ?? "unknown"}", not the least-privilege witcheck_app role. See docs/LAUNCH.md.`;
  if (env.ALLOW_OWNER_DB === "1") console.warn(message);
  else throw new Error(message);
}

/**
 * postgres.js options for the app's pool on the Supabase transaction pooler
 * (Supavisor, port 6543).
 *
 * `max_pipeline: 0` sends one query per connection at a time. By default
 * postgres.js pipelines the next query behind one without parameters on the
 * same connection. The pooler hands the server connection back at the first
 * query's end, so the pipelined query's reply never arrives: the request
 * hangs until the role's statement timeout, and the server connection stays
 * stuck for later requests too. The home page's parallel loads hit this
 * (`loadDaysHumansWon` has no parameters). Session-pooler and PGlite
 * connections never showed it, which is why tests and local runs passed.
 * Unpatched postgres.js 3.4.10 breaks `sql.begin` with `max_pipeline: 0`;
 * patches/postgres@3.4.10.patch fixes that, so keep the two together.
 */
export function appClientOptions(poolMax: number) {
  return {
    prepare: false, // the transaction pooler does not support prepared statements
    max: poolMax,
    // Read by postgres.js 3.4 (src/connection.js) but missing from its type
    // definitions, so this object is not annotated as postgres.Options.
    max_pipeline: 0,
    onnotice: () => {},
    connection: { TimeZone: "UTC" },
  };
}

/**
 * The app's database. Connects lazily on first use through the pooled
 * connection string (Supabase transaction pooler), so builds without a
 * database still work.
 */
export function getDb(): Database {
  if (!globalForDb.__witcheckDb) {
    const env = serverEnv();
    assertAppRole(env.DATABASE_URL, process.env);
    const client = postgres(
      env.DATABASE_URL,
      appClientOptions(env.DATABASE_POOL_MAX),
    );
    globalForDb.__witcheckDb = drizzle(client, { schema });
  }
  return globalForDb.__witcheckDb;
}
