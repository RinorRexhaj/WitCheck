import Link from "next/link";
import { Suspense } from "react";

import { BossCard } from "@/components/game/boss-card";
import { EmptyState } from "@/components/game/empty-state";
import { ScoreHeadline } from "@/components/game/score-headline";
import { StatTile } from "@/components/game/stat-tile";
import { TugOfWarBar } from "@/components/game/tug-of-war-bar";
import { SiteHeader } from "@/components/site/site-header";
import { ROUNDS_PER_DAY, TIER_DAYS, TIER_LABELS } from "@/lib/game";
import { firstParam, loadHomeState } from "@/lib/home";

type HomeProps = PageProps<"/">;

async function previewParam(searchParams: HomeProps["searchParams"]) {
  return firstParam((await searchParams).as);
}

async function StreakPill({ searchParams }: Pick<HomeProps, "searchParams">) {
  const { record } = await loadHomeState(await previewParam(searchParams));
  if (!record || record.streak === 0) return null;
  return (
    <span className="rounded-full border-[1.5px] border-line px-3 py-1.5 text-[13px] font-semibold">
      Streak {record.streak}
    </span>
  );
}

async function HomeContent({ searchParams }: Pick<HomeProps, "searchParams">) {
  const { set, returning, record, tally, playersToday, answeredToday } =
    await loadHomeState(await previewParam(searchParams));
  const bossName = set?.boss.displayName ?? "today's boss";
  const todayTotal = tally.today.beat + tally.today.lost;
  const todayPct = todayTotal
    ? Math.round((100 * tally.today.beat) / todayTotal)
    : null;
  const fmt = (n: number) => n.toLocaleString("en-US");

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <div className="lg:col-start-1 lg:row-start-1">
          {set ? (
            <BossCard
              gameNumber={set.gameNumber}
              bossName={set.boss.displayName}
              tierLabel={`${TIER_LABELS[set.boss.tier]} · ${TIER_DAYS[set.boss.tier]}`}
              dateLabel={set.day}
            />
          ) : (
            <>
              <h1 className="sr-only">Today&apos;s boss</h1>
              <EmptyState
                title="No boss today yet"
                description="Today's puzzles have not been published. Check back soon."
              />
            </>
          )}
        </div>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <ScoreHeadline
            label="Humans vs AI · all-time games won"
            humans={fmt(tally.allTime.beat)}
            ai={fmt(tally.allTime.lost)}
          >
            <TugOfWarBar
              humansLabel={
                todayPct === null
                  ? `Today vs ${bossName}: no results yet`
                  : `Today vs ${bossName} ${todayPct}%`
              }
              aiLabel={todayPct === null ? "–" : `${100 - todayPct}%`}
              humansShare={todayTotal ? tally.today.beat / todayTotal : null}
            />
          </ScoreHeadline>
        </div>

        {set ? (
          <Link
            href={answeredToday >= ROUNDS_PER_DAY ? "/results" : "/play"}
            className="flex h-16 flex-col items-center justify-center gap-0.5 rounded-[14px] bg-btn text-btn-fg no-underline lg:col-start-1 lg:row-start-2 lg:h-[68px]"
          >
            <span className="text-[17px] font-semibold lg:text-lg">
              {answeredToday >= ROUNDS_PER_DAY
                ? "See today’s results"
                : answeredToday > 0
                  ? "Continue today’s rounds"
                  : returning
                    ? "Play today’s rounds"
                    : "Take on your first boss"}
            </span>
            <span className="text-xs opacity-80 lg:text-[13px]">
              {answeredToday >= ROUNDS_PER_DAY
                ? "Back tomorrow at 00:00 UTC for a new boss"
                : answeredToday > 0
                  ? `${ROUNDS_PER_DAY - answeredToday} of ${ROUNDS_PER_DAY} rounds left`
                  : `${ROUNDS_PER_DAY} rounds · about 2 minutes`}
            </span>
          </Link>
        ) : null}
      </div>

      <figure className="mt-2 flex flex-col gap-2 border-y border-faint px-1 py-4 lg:mt-0 lg:flex-row lg:flex-wrap lg:items-baseline lg:justify-between lg:gap-3 lg:px-0 lg:py-5">
        <blockquote className="font-display text-lg leading-snug lg:text-2xl">
          “[DAILY QUOTE]”
        </blockquote>
        <figcaption className="text-xs text-muted lg:text-[13px]">
          [QUOTE AUTHOR, SOURCE (YEAR)] · [SOURCE LINK]
        </figcaption>
      </figure>

      <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:gap-6">
        <section
          aria-labelledby="your-stats"
          className="flex flex-col gap-2.5 lg:flex-[2_1_520px]"
        >
          <h2
            id="your-stats"
            className="text-xs font-semibold tracking-[0.08em] text-muted uppercase"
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
                label={`record vs ${bossName}`}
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

        <section
          aria-labelledby="game-so-far"
          className="flex flex-col gap-2.5 lg:flex-[1_1_300px]"
        >
          <h2
            id="game-so-far"
            className="text-xs font-semibold tracking-[0.08em] text-muted uppercase"
          >
            The game so far
          </h2>
          <div className="grid grid-cols-2 gap-2 lg:gap-2.5">
            <StatTile
              value={fmt(tally.daysHumansWon)}
              label="bosses beaten by humanity"
            />
            <StatTile value={fmt(playersToday)} label="players today" />
          </div>
        </section>
      </div>

      <nav aria-label="More" className="pt-1">
        <ul className="flex justify-between gap-4 text-[13px] lg:justify-start lg:gap-6">
          <li>
            <Link href="/roster">Boss roster</Link>
          </li>
          <li>
            <Link href="/rules">Rules of engagement</Link>
          </li>
          <li>
            <Link href="/rules#how-it-works">How it works</Link>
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
      <div className="h-[84px] rounded-2xl border-[1.5px] border-dashed border-dash lg:h-32" />
      <div className="h-44 rounded-2xl border-[1.5px] border-dashed border-dash" />
    </div>
  );
}

export default function HomePage({ searchParams }: HomeProps) {
  return (
    <>
      <SiteHeader
        current="/"
        trailing={
          <Suspense fallback={null}>
            <StreakPill searchParams={searchParams} />
          </Suspense>
        }
      />
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-5 pt-4 pb-7 lg:gap-7 lg:px-8 lg:pt-9 lg:pb-10"
      >
        <Suspense fallback={<HomeLoading />}>
          <HomeContent searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
