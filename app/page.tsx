import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { BossCard } from "@/components/game/boss-card";
import { EmptyState } from "@/components/game/empty-state";
import { LiveScoreHeadline } from "@/components/game/live-tug-of-war";
import { Bone } from "@/components/game/skeleton";
import { NextBossCountdown } from "@/components/game/next-boss-countdown";
import { StatTile } from "@/components/game/stat-tile";
import { StreakPill } from "@/components/game/streak-pill";
import { SiteHeader } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import {
  MIN_PUBLIC_COUNT,
  NAMES_ON_MAIN_SCREENS,
  ROUNDS_PER_DAY,
  tierLine,
} from "@/lib/game";
import { firstParam, loadHomeState } from "@/lib/home";
import { websiteJsonLd } from "@/lib/seo";
import { formatDbDay } from "@/lib/time";

type HomeProps = PageProps<"/">;

async function previewParam(searchParams: HomeProps["searchParams"]) {
  return firstParam((await searchParams).as);
}

async function StreakSlot({ searchParams }: Pick<HomeProps, "searchParams">) {
  const { record } = await loadHomeState(await previewParam(searchParams));
  if (!record || record.streak === 0) return null;
  return <StreakPill streak={record.streak} />;
}

async function HomeContent({ searchParams }: Pick<HomeProps, "searchParams">) {
  const {
    set,
    returning,
    record,
    tally,
    playersToday,
    answeredToday,
    finishedToday,
    msUntilReset,
  } = await loadHomeState(await previewParam(searchParams));
  // Null while the main screens only say "the boss".
  const bossName = NAMES_ON_MAIN_SCREENS
    ? (set?.boss.displayName ?? null)
    : null;
  const fmt = (n: number) => n.toLocaleString("en-US");

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <div className="lg:col-start-1 lg:row-start-1">
          {set ? (
            <BossCard
              headingLevel="h2"
              gameNumber={set.gameNumber}
              boss={set.boss}
              tierLabel={tierLine(set.boss.tier)}
              dateLabel={formatDbDay(set.day)}
            />
          ) : (
            <EmptyState
              title="No boss today yet"
              description="Today's puzzles have not been published. Check back soon."
            />
          )}
        </div>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <LiveScoreHeadline
            initial={{ allTime: tally.allTime, today: tally.today }}
            bossName={bossName}
          />
        </div>

        {set && finishedToday ? (
          // Finished today: a compact result and the countdown, not a
          // big Play button that leads nowhere new.
          <div className="flex flex-col gap-2 rounded-card border-[1.5px] border-line bg-surface p-4 lg:col-start-1 lg:row-start-2">
            <p className="font-display text-lg font-bold">
              You {finishedToday.score} – {finishedToday.par ?? "?"} par
              {finishedToday.beatBoss === null
                ? ""
                : finishedToday.beatBoss
                  ? " · you beat the boss"
                  : " · the boss won"}
            </p>
            <NextBossCountdown
              msUntilReset={msUntilReset}
              className="text-sm text-muted"
            />
            <Link
              href="/results"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-ink"
            >
              See today&rsquo;s results
            </Link>
          </div>
        ) : set ? (
          <Button
            asChild
            size="xl"
            className="flex-col gap-0.5 lg:col-start-1 lg:row-start-2 lg:h-[68px]"
          >
            <Link href="/play">
              <span className="text-lead font-semibold lg:text-lg">
                {answeredToday > 0
                  ? "Continue today’s rounds"
                  : returning
                    ? "Play today’s rounds"
                    : "Take on your first boss"}
              </span>
              <span className="text-xs opacity-80 lg:text-small">
                {answeredToday > 0
                  ? `${ROUNDS_PER_DAY - answeredToday} of ${ROUNDS_PER_DAY} rounds left`
                  : `${ROUNDS_PER_DAY} rounds · about 2 minutes`}
              </span>
            </Link>
          </Button>
        ) : null}
      </div>

      {/* The daily quote returns once each one has a verified source
          (PRODUCT.md); no placeholder ships in its place. */}

      <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:gap-6">
        <section
          aria-labelledby="your-stats"
          className="flex flex-col gap-2.5 lg:flex-[2_1_520px]"
        >
          <h2
            id="your-stats"
            className="text-eyebrow font-semibold tracking-[0.08em] text-muted uppercase"
          >
            Your stats
          </h2>
          {record ? (
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-2.5">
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
        {tally.allTime.beat + tally.allTime.lost >= MIN_PUBLIC_COUNT ? (
          <section
            aria-labelledby="game-so-far"
            className="flex flex-col gap-2.5 lg:flex-[1_1_300px]"
          >
            <h2
              id="game-so-far"
              className="text-eyebrow font-semibold tracking-[0.08em] text-muted uppercase"
            >
              The game so far
            </h2>
            <div className="grid grid-cols-2 gap-2 lg:gap-2.5">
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

      <nav aria-label="More" className="pt-1">
        <ul className="flex flex-wrap gap-x-5 text-small lg:gap-6">
          <li>
            <Link href="/roster" className="inline-flex min-h-11 items-center">
              Boss roster
            </Link>
          </li>
          <li>
            <Link href="/days" className="inline-flex min-h-11 items-center">
              Past days
            </Link>
          </li>
          <li>
            <Link href="/rules" className="inline-flex min-h-11 items-center">
              Rules of engagement
            </Link>
          </li>
          <li>
            <Link
              href="/rules#how-it-works"
              className="inline-flex min-h-11 items-center"
            >
              How it works
            </Link>
          </li>
          <li>
            <Link href="/suggest" className="inline-flex min-h-11 items-center">
              Stump the AI
            </Link>
          </li>
          <li>
            <Link
              href="/feedback"
              className="inline-flex min-h-11 items-center"
            >
              Feedback
            </Link>
          </li>
        </ul>
      </nav>
    </>
  );
}

function HomeLoading() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading today&apos;s boss</span>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <Bone className="h-[148px] rounded-card lg:h-[190px]" />
        <Bone className="h-44 rounded-card lg:row-span-2" />
        <Bone className="h-16 rounded-card" />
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
      <SiteHeader
        current="/"
        trailing={
          <Suspense fallback={null}>
            <StreakSlot searchParams={searchParams} />
          </Suspense>
        }
      />
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-5 pt-4 pb-7 lg:gap-7 lg:px-8 lg:pt-9 lg:pb-10"
      >
        {/* Static, outside Suspense: in the prerendered shell, so every
            crawler and link unfurler sees what the game is from the first
            bytes, before today's boss streams in. */}
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-lead font-bold lg:text-xl">
            Turing Trap: beat today&apos;s AI in five puzzles
          </h1>
          <p className="text-small text-muted lg:text-sm">
            A free daily puzzle game. Five quick rounds against a real AI model
            whose answers were recorded ahead of time; score more than its par
            to win. New rounds every day at 00:00 UTC. Two of the five are
            picture puzzles that have to be seen.
          </p>
        </div>
        <Suspense fallback={<HomeLoading />}>
          <HomeContent searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
