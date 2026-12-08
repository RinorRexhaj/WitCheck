/**
 * Keeps playtest sessions (e.g. test runs) out of the pilot report, or puts
 * them back. Nothing is deleted.
 *
 *   pnpm pilot:exclude <session-id…> [--reason "e2e test"]
 *   pnpm pilot:exclude <session-id…> --undo
 */
import { parseArgs } from "node:util";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { guardScript } from "@/db/environment";
import { excludeSessions } from "@/db/pilot-admin";
import * as schema from "@/db/schema";
import { describeDatabase, loadLocalEnv } from "@/db/scripts/env";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function main(): Promise<void> {
  loadLocalEnv();
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      reason: { type: "string" },
      undo: { type: "boolean", default: false },
      yes: { type: "boolean", default: false },
    },
  });
  if (positionals.length === 0)
    throw new Error("Give one or more playtest session IDs.");
  const bad = positionals.filter((id) => !UUID.test(id));
  if (bad.length) throw new Error(`Not session IDs: ${bad.join(", ")}`);

  const url = process.env.DATABASE_URL_DIRECT;
  if (!url) throw new Error("DATABASE_URL_DIRECT is not set.");
  console.log(
    `${values.undo ? "Including" : "Excluding"} sessions in ${describeDatabase(url)}`,
  );
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    const db = drizzle(client, { schema });
    await guardScript(db, url, ["pilot:exclude"], { yes: values.yes });
    const result = await excludeSessions(db, positionals, {
      reason: values.reason,
      undo: values.undo,
    });
    for (const s of result.changed)
      console.log(
        `  ${values.undo ? "included" : "excluded"} ${s.id} (${s.answers} answers)`,
      );
    for (const id of result.unknown) console.log(`  no session ${id}`);
    if (result.unknown.length) process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
