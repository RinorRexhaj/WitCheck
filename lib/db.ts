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

/** In production the app should connect as witcheck_app (docs/LAUNCH.md). */
function warnIfOwnerRole(url: string): void {
  if (process.env.NODE_ENV !== "production") return;
  const user = databaseUser(url);
  if (user !== "witcheck_app")
    console.warn(
      `DATABASE_URL connects as "${user ?? "unknown"}", not the least-privilege witcheck_app role. See docs/LAUNCH.md.`,
    );
}

/**
 * The app's database. Connects lazily on first use through the pooled
 * connection string (Supabase transaction pooler), so builds without a
 * database still work.
 */
export function getDb(): Database {
  if (!globalForDb.__witcheckDb) {
    const env = serverEnv();
    warnIfOwnerRole(env.DATABASE_URL);
    const client = postgres(env.DATABASE_URL, {
      prepare: false, // the transaction pooler does not support prepared statements
      max: env.DATABASE_POOL_MAX,
      onnotice: () => {},
      connection: { TimeZone: "UTC" },
    });
    globalForDb.__witcheckDb = drizzle(client, { schema });
  }
  return globalForDb.__witcheckDb;
}
