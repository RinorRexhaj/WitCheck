import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { submissions } from "@/db/schema";
import { DailyRound } from "@/components/game/daily-round";
import { EmptyState } from "@/components/game/empty-state";
import { GridImage, PuzzleFigure } from "@/components/game/puzzle-figure";
import { ROUND_HEADING_ID, RoundFocus } from "@/components/game/round-focus";
import { DuelStrip } from "@/components/game/duel-strip";
import { RoundHeader } from "@/components/game/round-header";
import { RoundSkeleton } from "@/components/game/skeleton";
import { getPublicDailySet } from "@/lib/daily";
import { PageShell } from "@/components/site/page-shell";
import { StreakSlot } from "@/components/site/streak-slot";
import { getDb } from "@/lib/db";
import { bossTitle, ROUND_LABELS, ROUNDS_PER_DAY } from "@/lib/game";
import { getPlayerId } from "@/lib/player-server";
import { gridDocument } from "@/lib/puzzles/grid/grid";
import { playerScore, roundPoints } from "@/lib/scoring";
import { puzzleDay } from "@/lib/time";

// Today's puzzles: kept out of search (and the AI answer engines built on
// search indexes) so they stay fresh (DECISIONS.md, 2026-12-11). Players
// reach it from the home page.
export const metadata: Metadata = {
  title: "Play",
  robots: { index: false },
};

const MAIN_CLASS =
  "mx-auto flex w-full max-w-page flex-1 flex-col px-4 py-6 md:px-6 md:py-8";

async function PlayContent() {
  await connection();
  const now = new Date();
  const day = puzzleDay(now);
  const db = getDb();
  const set = await getPublicDailySet(db, day, now);

  if (!set) {
    return (
      <PageShell trailing={<StreakSlot />}>
        <h1 className="font-display text-display font-extrabold text-balance">
          No boss today yet
        </h1>
        <EmptyState
          title="Nothing to play right now"
          description="Today's puzzles have not been published. Check back soon."
          action={{ href: "/", label: "Back to home" }}
        />
      </PageShell>
    );
  }

  const playerId = await getPlayerId();
  const answered = playerId
    ? await db
        .select({ round: submissions.round, correct: submissions.isCorrect })
        .from(submissions)
        .where(
          and(
            eq(submissions.playerId, playerId),
            eq(submissions.puzzleDay, day),
          ),
        )
    : [];
  const done = new Set(answered.map((a) => a.round));
  const round = set.rounds.find((r) => !done.has(r.round));
  if (!round) redirect("/results");

  const { assets } = round;
  const options = round.options.map((option, index) => ({
    ...option,
    // Grid options are pictures: name them by their key number, as shown.
    label: assets.kind === "grids" ? `Option ${index + 1}` : option.label,
    preview:
      assets.kind === "grids" && assets.optionGrids[option.key] ? (
        <GridImage
          fit
          svg={gridDocument(
            assets.optionGrids[option.key]!,
            `Option ${index + 1}`,
          )}
        />
      ) : undefined,
  }));
  const worth = roundPoints(round.round);
  const hasFigure = assets.kind !== "none";

  // Only the public payload reaches the browser: prompt, options, assets.
  return (
    <>
      <RoundHeader
        // Remount when the server's count changes (e.g. a round answered in
        // another tab), so the scorecard and points never go stale.
        key={answered.length}
        round={round.round}
        outcomes={set.rounds.map(
          (r) => answered.find((a) => a.round === r.round)?.correct ?? null,
        )}
        duel={
          <DuelStrip
            round={round.round}
            initialPoints={playerScore(
              answered.map((a) => ({ round: a.round, correct: a.correct })),
            )}
            bossName={set.boss.displayName}
            bossTier={set.boss.tier}
          />
        }
      />
      <main id="main" className={MAIN_CLASS}>
        <div
          key={round.round}
          className={
            hasFigure
              ? "flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-8 lg:gap-y-6"
              : "mx-auto flex w-full max-w-2xl flex-col gap-5 lg:pt-6"
          }
        >
          <div
            className={`flex flex-col gap-1 ${hasFigure ? "lg:col-span-5 lg:col-start-8 lg:row-start-1" : ""}`}
          >
            {worth > 1 ? (
              // The run's climax: a banner, not just an eyebrow word.
              <p className="mb-2 flex min-h-8 animate-enter items-center gap-2 self-start rounded-full bg-accent-soft px-3 text-eyebrow font-semibold text-accent-soft-fg">
                <span aria-hidden className="font-mono">
                  ×2
                </span>
                Final round · double points
              </p>
            ) : null}
            <p className="eyebrow">
              Round {round.round} / {ROUNDS_PER_DAY} ·{" "}
              {ROUND_LABELS[round.roundType]}
            </p>
            <h1
              id={ROUND_HEADING_ID}
              tabIndex={-1}
              className="font-display text-h2 font-bold text-pretty outline-none"
            >
              {round.prompt}
            </h1>
            <RoundFocus key={round.round} round={round.round} />
          </div>

          {hasFigure ? (
            <section
              aria-label="Puzzle"
              className="min-w-0 rounded-panel border border-line bg-surface p-3 sm:p-6 lg:col-span-7 lg:col-start-1 lg:row-span-2 lg:row-start-1"
            >
              <PuzzleFigure assets={assets} />
            </section>
          ) : null}

          <div
            className={
              hasFigure
                ? "min-w-0 lg:col-span-5 lg:col-start-8 lg:row-start-2"
                : ""
            }
          >
            <DailyRound
              day={set.day}
              round={round.round}
              bossName={bossTitle(set.boss.displayName)}
              options={options}
              waitForAnimation={assets.kind === "shell"}
            />
          </div>
        </div>
      </main>
    </>
  );
}

function PlayLoading() {
  return (
    <main id="main" className={MAIN_CLASS}>
      <div role="status" className="flex flex-col gap-3 pt-2">
        <span className="sr-only">Loading today&apos;s round</span>
        <RoundSkeleton />
      </div>
    </main>
  );
}

export default function PlayPage() {
  return (
    <Suspense fallback={<PlayLoading />}>
      <PlayContent />
    </Suspense>
  );
}
