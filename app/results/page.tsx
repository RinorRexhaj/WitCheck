import { ArrowLeft, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { BossDetails } from "@/components/game/boss-details";
import { CountUp } from "@/components/game/count-up";
import { EmptyState } from "@/components/game/empty-state";
import { OptionBadge } from "@/components/game/option-badge";
import { GridImage } from "@/components/game/puzzle-figure";
import { ResultsRow } from "@/components/game/results-row";
import { ShareActions } from "@/components/game/share-actions";
import { RoundTiles } from "@/components/game/round-tiles";
import { WeekCard } from "@/components/game/week-card";
import { Bone } from "@/components/game/skeleton";
import { LiveTugOfWar } from "@/components/game/live-tug-of-war";
import { NextBossCountdown } from "@/components/game/next-boss-countdown";
import { PageShell } from "@/components/site/page-shell";
import { StreakSlot } from "@/components/site/streak-slot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  bossLabel,
  bossTitle,
  NAMES_ON_MAIN_SCREENS,
  ROUND_LABELS,
  ROUNDS_PER_DAY,
} from "@/lib/game";
import { loadMyDay } from "@/lib/my-day";
import { gridDocument } from "@/lib/puzzles/grid/grid";
import { puzzleReportHref } from "@/lib/feedback-link";
import { loadMyWeek } from "@/lib/me";
import { formatDbDay, msUntilReset } from "@/lib/time";

// One player's own day: not for search engines.
export const metadata: Metadata = {
  title: "Results",
  robots: { index: false },
};

async function ResultsContent() {
  const [{ result, record, tally, share, sharePath }, { week, today }] =
    await Promise.all([loadMyDay(), loadMyWeek()]);
  const msLeft = msUntilReset(new Date());

  if (!result || !result.finished) {
    return (
      <>
        <h1 className="font-display text-display font-extrabold text-balance">
          {!result
            ? "No boss today yet"
            : result.rounds.length === 0
              ? "You haven't played today"
              : "Finish today's rounds first"}
        </h1>
        <EmptyState
          title={
            result
              ? `${result.rounds.length} of ${ROUNDS_PER_DAY} rounds answered`
              : "Nothing to show"
          }
          description={
            result
              ? "Your score and the boss's par appear once you have answered all five rounds."
              : "Today's puzzles have not been published. Check back soon."
          }
          action={
            !result
              ? { href: "/", label: "Back to home" }
              : result.rounds.length === 0
                ? { href: "/play", label: "Play today's rounds" }
                : { href: "/play", label: "Continue playing" }
          }
        />
      </>
    );
  }

  const boss = bossLabel(result.boss.displayName);
  const vs = record?.vsBoss ?? { wins: 0, losses: 0 };
  /** An option as the player saw it: key number, then its words or grid. */
  const label = (key: string | null, round: (typeof result.rounds)[number]) => {
    const index = round.options.findIndex((o) => o.key === key);
    if (key === null || index < 0) return "None";
    const grid = round.optionGrids?.[key];
    return (
      <OptionBadge
        index={index}
        label={grid ? `Option ${index + 1}` : round.options[index]!.label}
        picture={
          grid ? (
            <GridImage svg={gridDocument(grid, `Option ${index + 1}`)} />
          ) : undefined
        }
      />
    );
  };

  const solved = (rounds: boolean[]) => rounds.filter(Boolean).length;

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-12 lg:items-stretch lg:gap-6">
        <Card
          variant="raised"
          aria-labelledby="verdict"
          className="justify-between lg:col-span-7"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="eyebrow">
                  Turing Trap #{result.gameNumber} ·{" "}
                  <span className="whitespace-nowrap">
                    {formatDbDay(result.day)}
                  </span>
                </p>
                {result.beatBoss ? (
                  <Badge mono className="min-h-8">
                    <CircleCheck aria-hidden size={16} />
                    Boss slain
                  </Badge>
                ) : null}
              </div>
              <h1
                id="verdict"
                className="animate-enter font-display text-h1 font-bold text-balance"
              >
                {result.beatBoss === null
                  ? `You scored ${result.score} of ${result.maxScore}`
                  : result.beatBoss
                    ? `You beat ${boss}`
                    : `${bossTitle(result.boss.displayName)} wins today`}
              </h1>
              <p className="font-display text-display font-extrabold">
                <span className="sr-only">
                  You {result.score}, the boss&apos;s par{" "}
                  {result.par ?? "not set"}
                </span>
                <span aria-hidden>
                  You{" "}
                  <span className="text-accent">
                    <CountUp value={result.score} />
                  </span>{" "}
                  –{" "}
                  {result.par === null ? (
                    "?"
                  ) : (
                    <CountUp value={result.par} delayMs={300} />
                  )}{" "}
                  par
                </span>
              </p>
              <p className="text-small text-muted">
                {result.par === null
                  ? "The boss's par is not set yet"
                  : `The boss's par was ${result.par} of ${result.maxScore}`}{" "}
                · record vs {NAMES_ON_MAIN_SCREENS ? boss : "the boss"} now{" "}
                {vs.wins}–{vs.losses}
              </p>
            </div>

            <Card as="div" variant="inset">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="eyebrow">Your rounds</p>
                {record && record.streak > 0 ? (
                  <p className="text-eyebrow font-semibold text-accent">
                    Streak: {record.streak} day{record.streak === 1 ? "" : "s"}
                  </p>
                ) : null}
              </div>
              <RoundTiles rounds={result.rounds.map((r) => r.correct)} />
              <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-small text-muted">
                <span>
                  You won {solved(result.rounds.map((r) => r.correct))} of{" "}
                  {ROUNDS_PER_DAY} rounds
                </span>
                {share ? (
                  <span>
                    {bossTitle(result.boss.displayName)} solved{" "}
                    {solved(share.aiRounds)} of {ROUNDS_PER_DAY}
                  </span>
                ) : null}
              </p>
            </Card>

            <BossDetails boss={result.boss} />
          </div>

          <div className="flex flex-col gap-3 border-t border-line pt-4">
            {share ? (
              <ShareActions
                input={share}
                sharePath={sharePath}
                showText={false}
                showCopyLink
              />
            ) : null}
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline" size="sm">
                <Link href="/">
                  <ArrowLeft aria-hidden size={18} />
                  Back to Today
                </Link>
              </Button>
              {share ? (
                <Button asChild variant="outline" size="sm">
                  <Link href="/share">Share card</Link>
                </Button>
              ) : null}
            </div>
          </div>
        </Card>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
          <Card aria-labelledby="next-heading" className="gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 id="next-heading" className="eyebrow">
                Next puzzle set
              </h2>
              <p className="eyebrow text-accent">00:00 UTC</p>
            </div>
            <NextBossCountdown
              msUntilReset={msLeft}
              className="flex flex-col text-small text-muted"
              timeClassName="font-mono text-h1 font-bold text-ink tabular-nums"
            />
            <p className="text-small text-muted">
              Five new rounds, the same for everyone.
            </p>
          </Card>
          <WeekCard
            week={week}
            today={today}
            headingId="week-heading"
            streak={record?.streak ?? 0}
          />
          <Card
            aria-label="Humans vs AI today"
            className="flex-1 justify-center"
          >
            <p className="eyebrow">Humans vs AI · today</p>
            <LiveTugOfWar
              initial={{ allTime: tally.allTime, today: tally.today }}
            />
          </Card>
        </div>
      </div>

      <section
        aria-labelledby="breakdown-heading"
        className="flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="breakdown-heading" className="font-display text-h2 font-bold">
            Round by round
          </h2>
          <p className="text-small text-muted">
            Open a round to see what the boss answered
          </p>
        </div>
        <ul aria-label="Rounds" className="flex flex-col gap-2">
          {result.rounds.map((round) => (
            <ResultsRow
              key={round.round}
              tile={round.points > 1 ? `×${round.points}` : `R${round.round}`}
              name={`Round ${round.round} · ${ROUND_LABELS[round.roundType]}`}
              won={round.correct}
              points={round.points}
              botRuns={
                round.bot.graded > 0
                  ? `boss right in ${round.bot.correct} of ${round.bot.graded} runs`
                  : "no boss runs"
              }
              modalWrongAnswer={
                round.bot.modalWrongAnswer === null
                  ? null
                  : label(round.bot.modalWrongAnswer, round)
              }
              optionNumbers={Object.fromEntries(
                round.options.map((o, i) => [o.key, i + 1]),
              )}
              puzzleId={round.puzzleId}
              defaultOpen={round.round === ROUNDS_PER_DAY}
              detail={{
                prompt: round.prompt,
                yours: label(round.choice, round),
                correct: label(round.correctAnswer, round),
                credit: round.credit,
                reportHref: puzzleReportHref(
                  result.day,
                  round.round,
                  "/results",
                ),
              }}
            />
          ))}
        </ul>
        <p className="text-small text-muted">
          Model ID, date and settings for every run:{" "}
          <Link href="/rules" className="text-ink underline underline-offset-4">
            Rules of engagement
          </Link>
        </p>
      </section>
    </>
  );
}

function ResultsLoading() {
  return (
    <div role="status" className="grid gap-4 lg:grid-cols-12 lg:gap-6">
      <span className="sr-only">Loading your results</span>
      <Bone className="h-[420px] rounded-panel lg:col-span-7" />
      <div className="flex flex-col gap-4 lg:col-span-5">
        <Bone className="h-36 rounded-panel" />
        <Bone className="h-48 rounded-panel" />
      </div>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <PageShell trailing={<StreakSlot />}>
      <Suspense fallback={<ResultsLoading />}>
        <ResultsContent />
      </Suspense>
    </PageShell>
  );
}
