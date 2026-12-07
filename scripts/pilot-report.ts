/**
 * Writes docs/pilot/REPORT.md from playtest answers and manual chat runs in
 * the dev database (`pnpm pilot:report`).
 */
import { mkdirSync, writeFileSync } from "node:fs";

import { and, count, eq, isNotNull, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "@/db/schema";
import {
  models,
  modelRuns,
  pilotResponses,
  pilotSessions,
  puzzles,
} from "@/db/schema";
import { describeDatabase, loadLocalEnv } from "@/db/scripts/env";
import { PILOT_ROUND_TYPES } from "@/lib/pilot-round-types";
import {
  predictTheBotCandidates,
  renderReport,
  summarize,
  type BotRow,
} from "@/lib/pilot-report";
import { puzzleDay } from "@/lib/time";

async function main(): Promise<void> {
  loadLocalEnv();
  const url = process.env.DATABASE_URL_DIRECT;
  if (!url) throw new Error("DATABASE_URL_DIRECT is not set.");
  console.log(`Reading pilot data from ${describeDatabase(url)}`);
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    const db = drizzle(client, { schema });
    const humans = await db
      .select({
        roundType: puzzles.roundType,
        isCorrect: pilotResponses.isCorrect,
        ms: pilotResponses.ms,
      })
      .from(pilotResponses)
      .innerJoin(puzzles, eq(puzzles.id, pilotResponses.puzzleId))
      .innerJoin(pilotSessions, eq(pilotSessions.id, pilotResponses.sessionId))
      .where(isNull(pilotSessions.excludedAt));
    const [excluded] = await db
      .select({ n: count() })
      .from(pilotSessions)
      .where(isNotNull(pilotSessions.excludedAt));
    const bots = await db
      .select({
        roundType: puzzles.roundType,
        slug: puzzles.slug,
        batchId: modelRuns.batchId,
        tier: models.tier,
        parseStatus: modelRuns.parseStatus,
        isCorrect: modelRuns.isCorrect,
        parsedAnswer: modelRuns.parsedAnswer,
      })
      .from(modelRuns)
      .innerJoin(puzzles, eq(puzzles.id, modelRuns.puzzleId))
      .innerJoin(models, eq(models.modelId, modelRuns.modelId))
      .where(and(eq(modelRuns.source, "manual_chat")));
    const botRows: BotRow[] = bots.map((row) => ({
      ...row,
      slug: row.slug ?? "(seed)",
      modelLabel: row.batchId.replace(/^manual:/, ""),
    }));
    const summaries = summarize(humans, botRows, PILOT_ROUND_TYPES);
    mkdirSync("docs/pilot", { recursive: true });
    writeFileSync(
      "docs/pilot/REPORT.md",
      renderReport(
        summaries,
        predictTheBotCandidates(botRows),
        puzzleDay(),
        excluded?.n ?? 0,
      ),
    );
    console.log(
      `Wrote docs/pilot/REPORT.md (${humans.length} playtest answers, ${botRows.length} chat runs).`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
