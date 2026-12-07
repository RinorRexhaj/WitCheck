import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CountUp } from "@/components/game/count-up";
import { EmptyState } from "@/components/game/empty-state";
import { ResultsRow } from "@/components/game/results-row";
import { ShareActions } from "@/components/game/share-actions";
import { ShareCard } from "@/components/game/share-card";
import { LiveTugOfWar } from "@/components/game/live-tug-of-war";
import { NextBossCountdown } from "@/components/game/next-boss-countdown";
import { SiteHeader } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import { ROUND_LABELS } from "@/lib/game";
import { loadMyDay } from "@/lib/my-day";
import { humanityStatus } from "@/lib/share";
import { msUntilReset } from "@/lib/time";

export const metadata: Metadata = { title: "Results" };

async function ResultsContent() {
  const { result, record, tally, share, sharePath } = await loadMyDay();
  const msLeft = msUntilReset(new Date());

  if (!result || !result.finished) {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="font-display text-2xl font-bold">
          {result ? "Finish today's rounds first" : "No boss today yet"}
        </h1>
        <EmptyState
          title={
            result
              ? `${result.rounds.length} of 5 rounds answered`
              : "Nothing to show"
          }
          description={
            result
              ? "Your score and the boss's par appear once you have answered all five rounds."
              : "Today's puzzles have not been published. Check back soon."
          }
          action={
            result
              ? { href: "/play", label: "Continue playing" }
              : { href: "/", label: "Back to home" }
          }
        />
      </section>
    );
  }

  const boss = result.boss.displayName;
  const vs = record?.vsBoss ?? { wins: 0, losses: 0 };
  const label = (
    key: string | null,
    options: { key: string; label: string }[],
  ) =>
    key === null
      ? "None"
      : `${key} · ${options.find((o) => o.key === key)?.label ?? ""}`;

  return (
    <>
      <section className="flex min-w-0 flex-col gap-3 lg:flex-[1_1_560px] lg:gap-5">
        <div className="flex flex-col items-center gap-1.5 rounded-2xl border-[1.5px] border-line bg-surface p-3 text-center lg:flex-row lg:flex-wrap lg:items-end lg:gap-6 lg:border-0 lg:bg-transparent lg:p-0 lg:text-left">
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
              Turing Trap #{result.gameNumber} · you vs {boss}
            </p>
            <h1
              className={`animate-enter font-display text-2xl leading-tight font-bold lg:text-4xl ${result.beatBoss ? "text-accent" : ""}`}
            >
              {result.beatBoss === null
                ? `You scored ${result.score} of ${result.maxScore}`
                : result.beatBoss
                  ? `You beat ${boss}`
                  : `${boss} wins today`}
            </h1>
            <p className="font-display text-[40px] leading-none font-bold lg:text-[64px]">
              <span className="sr-only">
                You {result.score}, the boss&apos;s par{" "}
                {result.par ?? "not set"}
              </span>
              <span aria-hidden>
                <span className="text-accent">
                  <CountUp value={result.score} />
                </span>{" "}
                –{" "}
                {result.par === null ? (
                  "?"
                ) : (
                  <CountUp value={result.par} delayMs={300} />
                )}
              </span>
            </p>
          </div>
          <div className="flex flex-col gap-1 lg:pb-1.5">
            <p className="text-sm font-semibold lg:text-lg">
              {result.beatBoss === null
                ? "The boss's par is not set yet"
                : result.beatBoss
                  ? "You scored more than the boss's par"
                  : "The boss's par was too much today"}
            </p>
            <p className="text-xs text-muted lg:text-sm">
              {result.par === null
                ? `You scored ${result.score} of ${result.maxScore}`
                : `Bot's par was ${result.par} of ${result.maxScore}`}{" "}
              · record vs {boss} now {vs.wins}–{vs.losses}
              {record && record.streak > 1
                ? ` · ${record.streak}-day streak`
                : ""}
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border-[1.5px] border-line bg-surface">
          <div
            aria-hidden
            className="grid grid-cols-[1fr_56px_72px_28px] gap-2 border-b border-faint px-3.5 py-2.5 text-[11px] font-semibold tracking-[0.06em] text-muted uppercase lg:grid-cols-[1fr_80px_100px_220px_32px] lg:gap-3 lg:px-[18px] lg:py-3"
          >
            <span>Round</span>
            <span>You</span>
            <span>Bot runs</span>
            <span className="hidden lg:inline">Most common wrong answer</span>
            <span />
          </div>
          <ul aria-label="Rounds">
            {result.rounds.map((round) => (
              <ResultsRow
                key={round.round}
                name={`${round.round} · ${ROUND_LABELS[round.roundType]}${round.points > 1 ? " (×2)" : ""}`}
                you={round.correct ? "Won" : "Lost"}
                botRuns={
                  round.bot.graded > 0
                    ? `${round.bot.correct} / ${round.bot.graded}`
                    : "–"
                }
                modalWrongAnswer={label(
                  round.bot.modalWrongAnswer,
                  round.options,
                )}
                puzzleId={round.puzzleId}
              />
            ))}
          </ul>
        </div>

        <div className="lg:hidden">
          <LiveTugOfWar
            initial={{ allTime: tally.allTime, today: tally.today }}
          />
        </div>

        {share ? (
          // Phone: the squares are the day's identity, and Share is one tap.
          <div className="flex flex-col gap-3 lg:hidden">
            <ShareCard
              gameNumber={String(share.gameNumber)}
              bossName={share.bossName}
              meScore={String(share.score)}
              aiScore={String(share.par)}
              meRounds={share.meRounds}
              aiRounds={share.aiRounds}
              status={humanityStatus(tally.today.beat, tally.today.lost)}
              url=""
            />
            <ShareActions
              input={share}
              sharePath={sharePath}
              showText={false}
            />
          </div>
        ) : null}

        <NextBossCountdown
          msUntilReset={msLeft}
          className="text-center text-sm text-muted lg:hidden"
        />

        <div className="grid grid-cols-2 gap-2.5 lg:hidden">
          <Button asChild variant="outline">
            <Link href="/share">Share page</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/roster">Boss roster</Link>
          </Button>
        </div>

        <p className="text-center text-xs text-muted lg:text-left lg:text-[13px]">
          Model ID, date and settings for every run:{" "}
          <Link href="/rules" className="text-ink">
            Rules of engagement
          </Link>
        </p>
      </section>

      <aside
        aria-label="Share"
        className="hidden min-w-0 flex-col gap-5 lg:flex lg:flex-[1_1_340px]"
      >
        {share ? (
          <>
            <ShareCard
              gameNumber={String(share.gameNumber)}
              bossName={share.bossName}
              meScore={String(share.score)}
              aiScore={String(share.par)}
              meRounds={share.meRounds}
              aiRounds={share.aiRounds}
              status={humanityStatus(tally.today.beat, tally.today.lost)}
              url=""
            />
            <ShareActions
              input={share}
              sharePath={sharePath}
              showText={false}
            />
          </>
        ) : null}
        <LiveTugOfWar
          initial={{ allTime: tally.allTime, today: tally.today }}
        />
        <NextBossCountdown
          msUntilReset={msLeft}
          className="rounded-[14px] border-[1.5px] border-dashed border-dash p-3.5 text-sm leading-normal text-muted"
        />
      </aside>
    </>
  );
}

function ResultsLoading() {
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">Loading your results</span>
      <div className="h-32 rounded-2xl border-[1.5px] border-dashed border-dash" />
    </div>
  );
}

export default function ResultsPage() {
  return (
    <>
      <SiteHeader subtitle="Today's results" />
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-5 pt-4 pb-7 lg:flex-row lg:flex-wrap lg:items-start lg:gap-8 lg:px-8 lg:pt-8"
      >
        <Suspense fallback={<ResultsLoading />}>
          <ResultsContent />
        </Suspense>
      </main>
    </>
  );
}
