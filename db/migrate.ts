/**
 * Applies the SQL migrations in db/migrations (`pnpm db:migrate`).
 * Uses DATABASE_URL_DIRECT: a session-mode connection (Supabase session
 * pooler, port 5432), not the transaction pooler the app uses.
 */
import { fileURLToPath } from "node:url";

import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

import { describeDatabase, loadLocalEnv } from "./scripts/env";

const migrationsFolder = fileURLToPath(
  new URL("./migrations", import.meta.url),
);

async function main(): Promise<void> {
  loadLocalEnv();
  const url = process.env.DATABASE_URL_DIRECT;
  if (!url) {
    throw new Error(
      "DATABASE_URL_DIRECT is not set. Copy .env.example to .env.local and fill it in.",
    );
  }

  console.log(
    `Applying migrations to ${describeDatabase(url)} (DATABASE_ENV=${process.env.DATABASE_ENV ?? "unset"})`,
  );
  const client = postgres(url, {
    max: 1,
    onnotice: () => {},
    connection: { TimeZone: "UTC" },
  });
  try {
    await migrate(drizzle(client), { migrationsFolder });
    console.log("Migrations applied.");
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
