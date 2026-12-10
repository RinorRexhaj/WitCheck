/**
 * Reviews player feedback from `/feedback` (owner role, offline):
 *
 *   pnpm feedback list [--status new] [--kind bug|puzzle|idea|other]
 *   pnpm feedback set <id> triaged|done|wontfix [--note "…"] [--yes]
 *
 * `list` shows puzzle reports grouped by puzzle first, most-reported on top.
 * Feedback can hold personal details: never paste this output anywhere public.
 */
import { parseArgs } from "node:util";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { guardScript } from "@/db/environment";
import {
  groupPuzzleReports,
  listFeedback,
  setFeedbackStatus,
  type FeedbackKind,
  type FeedbackRow,
  type FeedbackStatus,
} from "@/db/feedback-admin";
import * as schema from "@/db/schema";
import { describeDatabase, loadLocalEnv } from "@/db/scripts/env";
import { FEEDBACK_KINDS, FEEDBACK_STATUSES } from "@/lib/game";

const isStatus = (value: string | undefined): value is FeedbackStatus =>
  (FEEDBACK_STATUSES as readonly string[]).includes(value ?? "");
const isKind = (value: string | undefined): value is FeedbackKind =>
  (FEEDBACK_KINDS as readonly string[]).includes(value ?? "");

function print(row: FeedbackRow): void {
  const where = [
    row.page,
    row.puzzleDay && row.round ? `${row.puzzleDay} round ${row.round}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  console.log(
    `\n${row.id}  ${row.status}  ${row.kind}  ${row.createdAt.toISOString().slice(0, 16)}  player: ${row.playerId}`,
  );
  if (where) console.log(`  About: ${where}`);
  console.log(`  ${row.message.replace(/\n/g, "\n  ")}`);
  if (row.userAgent) console.log(`  Browser: ${row.userAgent}`);
  if (row.reviewNote) console.log(`  Review note: ${row.reviewNote}`);
}

async function main(): Promise<void> {
  loadLocalEnv();
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      status: { type: "string" },
      kind: { type: "string" },
      note: { type: "string" },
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
        throw new Error(`--status must be ${FEEDBACK_STATUSES.join(", ")}`);
      if (values.kind !== undefined && !isKind(values.kind))
        throw new Error(`--kind must be ${FEEDBACK_KINDS.join(", ")}`);
      console.log(`Feedback in ${describeDatabase(url)}`);
      const rows = await listFeedback(db, {
        status: values.status,
        kind: values.kind,
      });
      const groups = groupPuzzleReports(rows);
      if (groups.length) {
        console.log("\nPuzzle reports by puzzle:");
        for (const group of groups)
          console.log(
            `  ${group.reports.length} × ${group.slug ?? group.puzzleId}`,
          );
      }
      for (const row of rows) print(row);
      console.log(`\n${rows.length} message(s).`);
    } else if (command === "set") {
      if (!target || !isStatus(decision) || decision === "new")
        throw new Error("Usage: set <id> triaged|done|wontfix [--note …]");
      await guardScript(db, url, ["feedback:review"], { yes: values.yes });
      const ok = await setFeedbackStatus(
        db,
        target,
        decision,
        values.note ?? null,
      );
      if (!ok) throw new Error(`No feedback ${target}.`);
      console.log(`${target} is now ${decision}.`);
    } else {
      throw new Error("Commands: list, set (see the file header).");
    }
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
