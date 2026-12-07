import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "@/db/schema";
import type { Database } from "@/db/types";
import { serverEnv } from "@/lib/env";

const globalForDb = globalThis as typeof globalThis & {
  __witcheckDb?: Database;
};

/**
 * The app's database. Connects lazily on first use through the pooled
 * connection string (Supabase transaction pooler), so builds without a
 * database still work.
 */
export function getDb(): Database {
  if (!globalForDb.__witcheckDb) {
    const env = serverEnv();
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
