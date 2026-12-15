/**
 * Which kind of database a CLI script is connected to, read from the database
 * itself (`app_meta`, set by hand per project) rather than from a label in
 * `.env.local` that can drift from the connection string (security review M5).
 *
 * - development and test: every script may write.
 * - production: only the real content paths (imports, scheduling, the par,
 *   excluding playtests, marking testers), and only with `--yes`. Never fake data.
 * - no marker: every write is refused.
 */
import { eq } from "drizzle-orm";

import { appMeta } from "./schema";
import { describeDatabase } from "./scripts/env";
import type { Database } from "./types";

export const DB_ENVIRONMENTS = ["development", "test", "production"] as const;
export type DbEnvironment = (typeof DB_ENVIRONMENTS)[number];

export type ScriptAction =
  | "seed"
  | "fake-runs"
  | "replace-seed"
  | "approve-all"
  | "puzzles:import"
  | "pilot:import"
  | "pilot:exclude"
  | "daily:schedule"
  | "daily:set-par"
  | "testers"
  | "submissions:review"
  | "feedback:review";

/** What production allows; everything else (fake data) is refused there. */
export const PRODUCTION_ACTIONS: ReadonlySet<ScriptAction> = new Set([
  "puzzles:import",
  "pilot:import",
  "pilot:exclude",
  "daily:schedule",
  "daily:set-par",
  "testers",
  "submissions:review",
  "feedback:review",
]);

const SET_IT =
  "Set it by hand in the database (SQL editor), for example: " +
  "insert into app_meta values ('environment', 'development');";

/** The `environment` row of `app_meta`, or null when it is missing. */
export async function readDbEnvironment(
  db: Database,
): Promise<DbEnvironment | null> {
  const [row] = await db
    .select({ value: appMeta.value })
    .from(appMeta)
    .where(eq(appMeta.key, "environment"));
  const value = row?.value;
  return (DB_ENVIRONMENTS as readonly string[]).includes(value ?? "")
    ? (value as DbEnvironment)
    : null;
}

/** Throws unless every action may run against `environment`. */
export function assertScriptAllowed(
  environment: DbEnvironment | null,
  actions: readonly ScriptAction[],
  options: { yes: boolean },
): void {
  if (environment === null)
    throw new Error(
      `Refusing to write: this database has no app_meta environment. ${SET_IT}`,
    );
  if (environment !== "production") return;
  const refused = actions.filter((action) => !PRODUCTION_ACTIONS.has(action));
  if (refused.length > 0)
    throw new Error(
      `Refusing: ${refused.join(", ")} never runs against a production database.`,
    );
  if (!options.yes)
    throw new Error(
      "This is the production database. Check the target above, then run again with --yes.",
    );
}

/** The Supabase project ref in a connection string, if there is one. */
export function projectRef(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = /^db\.([a-z0-9]+)\.supabase\.co$/.exec(parsed.hostname);
    if (host) return host[1]!;
    // Pooler connections carry it in the user name: postgres.<ref>.
    const user = /^[^.]+\.([a-z0-9]+)$/.exec(
      decodeURIComponent(parsed.username),
    );
    if (user && parsed.hostname.endsWith(".supabase.com")) return user[1]!;
  } catch {
    // Unparseable: no ref.
  }
  return null;
}

/**
 * Prints the target and its environment, then refuses unless `actions` may
 * run there. Call before the script's first write.
 */
export async function guardScript(
  db: Database,
  url: string,
  actions: readonly ScriptAction[],
  options: { yes: boolean } = { yes: process.argv.includes("--yes") },
): Promise<DbEnvironment> {
  const environment = await readDbEnvironment(db);
  const ref = projectRef(url);
  const hint = process.env.DATABASE_ENV;
  console.log(
    `Target: ${describeDatabase(url)}${ref ? ` (Supabase project ${ref})` : ""}, ` +
      `environment ${environment ?? "not set"}` +
      (hint && hint !== environment ? ` (DATABASE_ENV says ${hint})` : ""),
  );
  assertScriptAllowed(environment, actions, options);
  return environment!;
}
