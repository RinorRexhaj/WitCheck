import { ChartColumn } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { BossCard } from "@/components/game/boss-card";
import { EmptyState } from "@/components/game/empty-state";
import { LiveScoreHeadline } from "@/components/game/live-tug-of-war";
import { Bone } from "@/components/game/skeleton";
import { NextBossCountdown } from "@/components/game/next-boss-countdown";
import { StatTile } from "@/components/game/stat-tile";
import { RoundTiles } from "@/components/game/round-tiles";
import { ShareButton } from "@/components/game/share-actions";
import { WeekCard } from "@/components/game/week-card";
import { PageIntro, PageShell } from "@/components/site/page-shell";
import { StreakSlot } from "@/components/site/streak-slot";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  MIN_PUBLIC_COUNT,
  NAMES_ON_MAIN_SCREENS,
  ROUNDS_PER_DAY,
  tierLine,
} from "@/lib/game";
import { firstParam, loadHomeState } from "@/lib/home";
import { loadMyWeek } from "@/lib/me";
import { websiteJsonLd } from "@/lib/seo";
import { formatDbDay } from "@/lib/time";

type HomeProps = PageProps<"/">;

async function previewParam(searchParams: HomeProps["searchParams"]) {
  return firstParam((await searchParams).as);
}

async function HomeContent({ searchParams }: Pick<HomeProps, "searchParams">) {
  const [home, { week, today }] = await Promise.all([
    previewParam(searchParams).then(loadHomeState),
    loadMyWeek(),
  ]);
  const {
    set,
    returning,
    record,
    tally,
    playersToday,
    answeredToday,
    finishedToday,
    msUntilReset,
  } = home;
  // Null while the main screens only say "the boss".
  const bossName = NAMES_ON_MAIN_SCREENS
    ? (set?.boss.displayName ?? null)
    : null;
  const showGame = tally.allTime.beat + tally.allTime.lost >= MIN_PUBLIC_COUNT;
  const fmt = (n: number) => n.toLocaleString("en-US");

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-12 lg:items-stretch lg:gap-6">
        <div className="min-w-0 lg:col-span-7">
          {set ? (
            <BossCard
              gameNumber={set.gameNumber}
              boss={set.boss}
              tierLabel={tierLine(set.boss.tier)}
              dateLabel={formatDbDay(set.day)}
              beatBoss={finishedToday?.beatBoss ?? null}
              finished={finishedToday !== null}
            >
              {finishedToday ? (
                // Finished today: the result and the countdown, not a big
                // Play button that leads nowhere new.
                <>
                  <Card as="div" variant="inset">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <p className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-mono text-metric font-bold whitespace-nowrap text-accent tabular-nums">
                          You {finishedToday.score} – {finishedToday.par ?? "?"}{" "}
                          par
                        </span>
                        {finishedToday.beatBoss === null ? null : (
                          <span className="text-small font-semibold">
                            {finishedToday.beatBoss
                              ? "You beat the boss"
                              : "The boss won"}
                          </span>
                        )}
                      </p>
                      <NextBossCountdown
                        msUntilReset={msUntilReset}
                        className="font-mono text-eyebrow font-semibold text-muted"
                      />
                    </div>
                    <RoundTiles rounds={finishedToday.rounds} />
                  </Card>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <Button asChild size="sm">
                      <Link href="/results">
                        <ChartColumn aria-hidden size={18} />
                        See today&rsquo;s results
                      </Link>
                    </Button>
                    {finishedToday.share ? (
                      <ShareButton
                        input={finishedToday.share}
                        sharePath={finishedToday.sharePath}
                      />
                    ) : null}
                  </div>
                </>
              ) : (
                <Button asChild size="xl" className="flex-col gap-0 py-2">
                  <Link href="/play">
                    <span className="text-body font-semibold">
                      {answeredToday > 0
                        ? "Continue today’s rounds"
                        : returning
                          ? "Play today’s rounds"
                          : "Take on your first boss"}
                    </span>
                    <span className="text-eyebrow font-normal">
                      {answeredToday > 0
                        ? `${ROUNDS_PER_DAY - answeredToday} of ${ROUNDS_PER_DAY} rounds left`
                        : `${ROUNDS_PER_DAY} rounds · about 2 minutes`}
                    </span>
                  </Link>
                </Button>
              )}
            </BossCard>
          ) : (
            <EmptyState
              title="No boss today yet"
              description="Today's puzzles have not been published. Check back soon."
            />
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
          <LiveScoreHeadline
            initial={{ allTime: tally.allTime, today: tally.today }}
            bossName={bossName}
          />
          {/* Someone who has never played has no week to show yet. */}
          {record ? (
            <WeekCard
              week={week}
              today={today}
              headingId="week-heading"
              streak={record.streak}
              className="flex-1 justify-between"
            />
          ) : null}
        </div>
      </div>

      {/* The daily quote returns once each one has a verified source
          (PRODUCT.md); no placeholder ships in its place. */}

      <div className="grid gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="your-stats"
          className={`flex min-w-0 flex-col gap-2 ${showGame ? "lg:col-span-8" : "lg:col-span-12"}`}
        >
          <h2 id="your-stats" className="eyebrow">
            Your stats
          </h2>
          {record ? (
            <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              <StatTile
                value={`${record.streak} day${record.streak === 1 ? "" : "s"}`}
                label="streak"
              />
              <StatTile
                value={`${record.vsBoss.wins}–${record.vsBoss.losses}`}
                label={`record vs ${bossName ?? "the boss"}`}
              />
              <StatTile
                value={String(record.bossesSlain)}
                label="bosses slain"
              />
              <StatTile
                value={`${Math.round((100 * record.roundsWon.correct) / record.roundsWon.total)}%`}
                label="rounds won"
              />
            </div>
          ) : (
            <EmptyState
              title="No record yet"
              description="Play your first round to start your streak and your record against each boss."
              action={set ? { href: "/play", label: "Start now" } : undefined}
            />
          )}
        </section>

        {/* Before there are numbers, the score card above already says so. */}
        {showGame ? (
          <section
            aria-labelledby="game-so-far"
            className="flex min-w-0 flex-col gap-2 lg:col-span-4"
          >
            <h2 id="game-so-far" className="eyebrow">
              The game so far
            </h2>
            <div className="grid flex-1 grid-cols-2 gap-3 sm:gap-4">
              <StatTile
                value={fmt(tally.daysHumansWon)}
                label="bosses beaten by humanity"
              />
              <StatTile
                value={
                  playersToday >= MIN_PUBLIC_COUNT
                    ? fmt(playersToday)
                    : `Under ${MIN_PUBLIC_COUNT}`
                }
                label="players today"
              />
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
}

function HomeLoading() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading today&apos;s boss</span>
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
        <Bone className="h-[300px] rounded-panel lg:col-span-7 lg:h-[330px]" />
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Bone className="h-44 rounded-panel" />
          <Bone className="h-36 rounded-panel" />
        </div>
      </div>
    </div>
  );
}

// The canonical address of the home page, so a vercel.app or www copy of the
// live site isn't indexed alongside witcheck.io (metadataBase, lib/site.ts).
// The title names what the game is for search results; the layout's
// description stays.
export const metadata: Metadata = {
  title: {
    absolute: "Turing Trap: the daily puzzle game against AI · WitCheck",
  },
  alternates: { canonical: "/" },
};

export default function HomePage({ searchParams }: HomeProps) {
  return (
    <>
      <script
        type="application/ld+json"
        // Our own constant, escaped by websiteJsonLd (lib/seo.ts).
        dangerouslySetInnerHTML={{ __html: websiteJsonLd(process.env) }}
      />
      <PageShell current="/" trailing={<StreakSlot />}>
        {/* Static, outside Suspense: in the prerendered shell, so every
            crawler and link unfurler sees what the game is from the first
            bytes, before today's boss streams in. */}
        <PageIntro title="Turing Trap: beat today's AI in five puzzles">
          A free daily puzzle game. Five quick rounds against a real AI model
          whose answers were recorded ahead of time; score more than its par to
          win. New rounds every day at 00:00 UTC. Two of the five are picture
          puzzles that have to be seen.
        </PageIntro>
        <Suspense fallback={<HomeLoading />}>
          <HomeContent searchParams={searchParams} />
        </Suspense>
      </PageShell>
    </>
  );
}
