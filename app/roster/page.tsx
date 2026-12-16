import type { Metadata } from "next";
import { connection } from "next/server";
import { cache, Suspense } from "react";

import { RosterTabs } from "@/components/game/roster-tabs";
import { StatTile } from "@/components/game/stat-tile";
import { BossMark } from "@/components/game/boss-mark";
import { EmptyState } from "@/components/game/empty-state";
import { SiteHeader } from "@/components/site/site-header";
import { getDb } from "@/lib/db";
import {
  MIN_PUBLIC_COUNT,
  MODEL_TIERS,
  SOLE_BOSS,
  TIER_DAYS,
  TIER_LABELS,
  tierLine,
} from "@/lib/game";
import { getPlayerId } from "@/lib/player-server";
import { loadPlayerRecord, type PlayerRecord } from "@/lib/results";
import {
  loadAllTimeBosses,
  loadWeeklyRank,
  type BossAllTime,
  type WeeklyRank,
} from "@/lib/roster";
import { formatDbDay, puzzleDay } from "@/lib/time";

export const metadata: Metadata = {
  title: "Boss roster",
  description:
    "Every AI model that has been Turing Trap's daily boss, and humanity's record against each.",
  alternates: { canonical: "/roster" },
};

/** Everything the roster shows, loaded once per request. */
const loadRoster = cache(async () => {
  await connection();
  const now = new Date();
  const today = puzzleDay(now);
  const db = getDb();
  const playerId = await getPlayerId();
  const [record, bosses, rank] = await Promise.all([
    loadPlayerRecord(db, playerId, today),
    loadAllTimeBosses(db, today, now),
    loadWeeklyRank(db, playerId, today),
  ]);
  return { record, bosses, rank };
});

const pct = (share: number) => `${Math.round(100 * share)}%`;

/** Humanity's win rate, hidden until enough games make it meaningful. */
const shownRate = (boss: BossAllTime) =>
  boss.humanityWinRate === null || boss.games < MIN_PUBLIC_COUNT
    ? null
    : pct(boss.humanityWinRate);

/** What to say instead of a hidden rate. */
const noRate = (boss: BossAllTime) =>
  boss.games === 0 ? "No games yet" : "Too few games yet";

/** Humanity's record against every boss so far. */
function AllTime({ bosses }: { bosses: BossAllTime[] }) {
  if (bosses.length === 0)
    return (
      <EmptyState
        title="No bosses yet"
        description="Every boss appears here after its first day."
      />
    );
  return (
    <>
      <ul className="flex flex-col gap-2 lg:hidden">
        {bosses.map((boss) => (
          <li
            key={boss.modelId}
            className="flex items-center gap-3 rounded-card border-[1.5px] border-line bg-surface p-3"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-body font-semibold">
                {boss.displayName}
              </span>
              <span className="text-xs text-muted">
                {TIER_LABELS[boss.tier]} · last met {formatDbDay(boss.lastMet)}
              </span>
            </span>
            <span className="flex flex-col items-end gap-0.5">
              {shownRate(boss) === null ? (
                <span className="text-xs text-muted">{noRate(boss)}</span>
              ) : (
                <>
                  <span className="font-display text-base font-bold">
                    {shownRate(boss)}
                  </span>
                  <span className="text-micro text-muted">
                    humanity won · {boss.games} games
                  </span>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-card border-[1.5px] border-line bg-surface lg:block">
        <table className="w-full min-w-[600px] text-left text-body">
          <thead>
            <tr className="border-b border-faint text-micro tracking-[0.06em] text-muted uppercase">
              <th className="px-[18px] py-3 font-semibold">Model</th>
              <th className="px-3 py-3 font-semibold">
                {SOLE_BOSS ? "Tier" : "Tier · days"}
              </th>
              <th className="px-3 py-3 font-semibold">Days as boss</th>
              <th className="px-3 py-3 font-semibold">Humanity win rate</th>
              <th className="px-3 py-3 font-semibold">Last met</th>
            </tr>
          </thead>
          <tbody>
            {bosses.map((boss) => (
              <tr
                key={boss.modelId}
                className="border-b border-faint last:border-b-0"
              >
                <th scope="row" className="px-[18px] py-3 font-semibold">
                  {boss.displayName}
                </th>
                <td className="px-3 py-3 text-muted">{tierLine(boss.tier)}</td>
                <td className="px-3 py-3">{boss.days}</td>
                <td className="px-3 py-3">
                  {shownRate(boss) === null
                    ? noRate(boss)
                    : `${shownRate(boss)} of ${boss.games}`}
                </td>
                <td className="px-3 py-3 text-muted">
                  {formatDbDay(boss.lastMet)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Your bosses slain this week, against everyone's; no list of other players. */
function YourRank({
  rank,
  headingId,
}: {
  rank: WeeklyRank;
  /** Unique per copy: the tab and the desktop aside are both in the DOM. */
  headingId: string;
}) {
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-2 rounded-card border-[1.5px] border-line bg-surface p-4"
    >
      <h2
        id={headingId}
        className="text-eyebrow font-semibold tracking-[0.08em] text-muted uppercase"
      >
        Your rank · week of {formatDbDay(rank.weekStart)}
      </h2>
      {rank.slain === null ? (
        <p className="text-body">Finish a day this week to get a rank.</p>
      ) : (
        <>
          <p className="font-display text-2xl font-bold">
            {rank.slain} boss{rank.slain === 1 ? "" : "es"} slain
          </p>
          <p className="text-sm text-muted">
            {rank.betterThan === null
              ? "Not enough players this week yet for a ranking."
              : `Better than ${rank.betterThan}% of this week's ${rank.players} players.`}
          </p>
        </>
      )}
      {/* The week so far: filled = slain, outlined = lost, dashed = not
          finished (shape and words, not colour alone). */}
      <ol aria-label="This week" className="flex gap-2">
        {rank.days.map(({ day, slain }) => {
          const name = formatDbDay(day).split(" ")[0]!;
          return (
            <li key={day} className="flex flex-col items-center gap-1">
              <span
                aria-hidden
                className={`size-4 rounded-full ${slain === true ? "bg-accent" : slain === false ? "border-[1.5px] border-ink" : "border-[1.5px] border-dashed border-dash"}`}
              />
              <span className="text-micro text-muted">
                <span aria-hidden>{name.slice(0, 2)}</span>
                <span className="sr-only">
                  {name}:{" "}
                  {slain === true
                    ? "boss slain"
                    : slain === false
                      ? "the boss won"
                      : "not finished"}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted">
        Weeks run Monday to Sunday (UTC). A named leaderboard comes with
        optional sign-in.
      </p>
    </section>
  );
}

async function RankAside() {
  const { rank } = await loadRoster();
  return <YourRank rank={rank} headingId="rank-heading-aside" />;
}

/**
 * Your collection: every boss so far as a card. Met bosses show their mark
 * and your record, with a "Slain" stamp once beaten (outline and words, not
 * colour alone); the rest, and tiers with no boss yet, are silhouettes.
 */
function MyRecords({
  record,
  bosses,
}: {
  record: PlayerRecord | null;
  bosses: BossAllTime[];
}) {
  const mine = new Map(record?.byBoss.map((b) => [b.modelId, b]) ?? []);
  const tiersMet = new Set(bosses.map((b) => b.tier));
  // No promise of other tiers while one boss plays every day.
  const emptyTiers = SOLE_BOSS
    ? []
    : MODEL_TIERS.filter((tier) => !tiersMet.has(tier));
  return (
    <div className="flex flex-col gap-3">
      {mine.size === 0 ? (
        <EmptyState
          title="No bosses met yet"
          description="Finish a day's five rounds to add its boss to your roster."
          action={{ href: "/play", label: "Play today's rounds" }}
        />
      ) : null}
      <ul className="grid grid-cols-2 gap-2 lg:grid-cols-3 lg:gap-3">
        {bosses.map((boss) => {
          const met = mine.get(boss.modelId);
          return (
            <li
              key={boss.modelId}
              className={`relative flex flex-col gap-2 rounded-card border-[1.5px] bg-surface p-3 ${met ? "border-line" : "border-dashed border-dash"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <BossMark
                  name={boss.displayName}
                  tier={boss.tier}
                  muted={!met}
                />
                {met && met.wins > 0 ? (
                  <span className="rotate-[-4deg] rounded-md border-[1.5px] border-accent px-1.5 py-0.5 text-micro font-bold tracking-[0.06em] text-accent uppercase">
                    Slain
                  </span>
                ) : null}
              </div>
              <span className="text-body leading-tight font-semibold">
                {boss.displayName}
              </span>
              <span className="text-xs text-muted">
                {met
                  ? `You ${met.wins}–${met.losses} · ${TIER_LABELS[boss.tier]}`
                  : `Not met yet · ${tierLine(boss.tier)}`}
              </span>
            </li>
          );
        })}
        {emptyTiers.map((tier) => (
          <li
            key={tier}
            className="flex flex-col gap-2 rounded-card border-[1.5px] border-dashed border-dash bg-surface p-3"
          >
            <BossMark name="" tier={tier} muted />
            <span className="text-body leading-tight font-semibold text-muted">
              A {TIER_LABELS[tier].toLowerCase()} boss
            </span>
            <span className="text-xs text-muted">
              Meets you {TIER_DAYS[tier]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function RosterContent() {
  const { record, bosses, rank } = await loadRoster();
  const wins = record?.byBoss.reduce((n, b) => n + b.wins, 0) ?? 0;
  const losses = record?.byBoss.reduce((n, b) => n + b.losses, 0) ?? 0;
  return (
    <>
      {/* A new player sees the empty state below, not a row of zeros. */}
      {record ? (
        <div className="grid grid-cols-3 gap-2 lg:gap-3">
          <StatTile value={`${wins}–${losses}`} label="your record" />
          <StatTile value={String(record.bossesSlain)} label="bosses slain" />
          <StatTile
            value={`${record.streak} day${record.streak === 1 ? "" : "s"}`}
            label="streak"
          />
        </div>
      ) : null}
      <RosterTabs
        tabs={[
          {
            value: "mine",
            label: "My records",
            content: <MyRecords record={record} bosses={bosses} />,
          },
          {
            value: "all",
            label: "All-time",
            content: <AllTime bosses={bosses} />,
          },
          {
            value: "slayers",
            label: "Slayers",
            content: <YourRank rank={rank} headingId="rank-heading-tab" />,
          },
        ]}
      />
    </>
  );
}

const ladderNote = (
  <p className="rounded-card border-[1.5px] border-dashed border-dash p-3 text-small leading-[1.45] text-muted lg:p-3.5 lg:text-sm">
    {SOLE_BOSS
      ? `${SOLE_BOSS.displayName} is the boss every day for now.`
      : "Weekly ladder: lightweight models Mon–Tue, balanced Wed–Fri, flagships on the weekend."}
  </p>
);

export default function RosterPage() {
  return (
    <>
      <SiteHeader current="/roster" />
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-5 pt-5 pb-7 lg:flex-row lg:flex-wrap lg:items-start lg:gap-8 lg:px-8 lg:pt-8"
      >
        <section className="flex min-w-0 flex-col gap-4 lg:flex-[999_1_600px] lg:gap-5">
          <h1 className="font-display text-h2 font-bold lg:text-4xl">
            Boss roster
          </h1>
          <Suspense
            fallback={
              <p role="status" className="text-sm text-muted">
                Loading your roster…
              </p>
            }
          >
            <RosterContent />
          </Suspense>
          <div className="lg:hidden">{ladderNote}</div>
        </section>

        <aside
          aria-label="Your rank this week"
          className="hidden min-w-0 flex-col gap-4 lg:flex lg:flex-[1_1_300px]"
        >
          <Suspense fallback={null}>
            <RankAside />
          </Suspense>
          {ladderNote}
        </aside>
      </main>
    </>
  );
}
