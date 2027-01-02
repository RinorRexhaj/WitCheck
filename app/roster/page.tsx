import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { cache, Suspense } from "react";

import { RosterTabs } from "@/components/game/roster-tabs";
import { StatTile } from "@/components/game/stat-tile";
import { BossMark } from "@/components/game/boss-mark";
import { EmptyState } from "@/components/game/empty-state";
import { WeekCard } from "@/components/game/week-card";
import { PageIntro, PageShell } from "@/components/site/page-shell";
import { StreakSlot } from "@/components/site/streak-slot";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getDb } from "@/lib/db";
import {
  MIN_PUBLIC_COUNT,
  MODEL_TIERS,
  SOLE_BOSS,
  TIER_DAYS,
  TIER_LABELS,
  tierLine,
} from "@/lib/game";
import { loadMyRecord, loadMyWeek } from "@/lib/me";
import type { PlayerRecord } from "@/lib/results";
import { loadAllTimeBosses, type BossAllTime } from "@/lib/roster";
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
  const [record, bosses, { week, today }] = await Promise.all([
    loadMyRecord(),
    loadAllTimeBosses(getDb(), puzzleDay(now), now),
    loadMyWeek(),
  ]);
  return { record, bosses, week, today };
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
      <ul className="flex flex-col gap-2 md:hidden">
        {bosses.map((boss) => (
          <li
            key={boss.modelId}
            className="flex items-center gap-3 rounded-card border border-line bg-surface p-3"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-body font-semibold">
                {boss.displayName}
              </span>
              <span className="text-eyebrow text-muted">
                {TIER_LABELS[boss.tier]} · last met {formatDbDay(boss.lastMet)}
              </span>
            </span>
            <span className="flex flex-col items-end gap-0.5">
              {shownRate(boss) === null ? (
                <span className="text-eyebrow text-muted">{noRate(boss)}</span>
              ) : (
                <>
                  <span className="font-mono text-lead font-bold tabular-nums">
                    {shownRate(boss)}
                  </span>
                  <span className="text-micro text-muted">
                    humanity won · {boss.beat}–{boss.lost}
                  </span>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-card border border-line bg-surface md:block">
        <table className="w-full min-w-[540px] text-left text-small">
          <thead>
            <tr className="border-b border-line eyebrow">
              <th className="px-4 py-3 font-semibold">Model</th>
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
                className="border-b border-line last:border-b-0"
              >
                <th scope="row" className="px-4 py-3 font-semibold">
                  {boss.displayName}
                </th>
                <td className="px-3 py-3 text-muted">{tierLine(boss.tier)}</td>
                <td className="px-3 py-3">{boss.days}</td>
                <td className="px-3 py-3">
                  {shownRate(boss) === null
                    ? noRate(boss)
                    : `${shownRate(boss)} (${boss.beat}–${boss.lost})`}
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

const RANK_NOTE =
  "Weeks run Monday to Sunday (UTC). A named leaderboard comes with optional sign-in.";

async function RankAside() {
  const { week, today } = await loadRoster();
  return (
    <WeekCard
      week={week}
      today={today}
      headingId="rank-heading-aside"
      note={RANK_NOTE}
    />
  );
}

/**
 * Your collection: every boss so far as a card. Met bosses show their mark
 * and your record, with a "Slain" stamp once beaten (outline and words, not
 * colour alone); the rest, and tiers with no boss yet, are silhouettes.
 */
function MyRecords({
  record,
  bosses,
  today,
}: {
  record: PlayerRecord | null;
  bosses: BossAllTime[];
  today: string;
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
      <ul
        className={`grid gap-4 ${bosses.length + emptyTiers.length > 1 ? "sm:grid-cols-2" : ""}`}
      >
        {bosses.map((boss) => {
          const met = mine.get(boss.modelId);
          return (
            <Card
              as="li"
              variant="raised"
              key={boss.modelId}
              className={met ? "" : "border-dashed border-dash"}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-4">
                  <BossMark
                    name={boss.displayName}
                    tier={boss.tier}
                    muted={!met}
                  />
                  <div className="flex min-w-0 flex-col">
                    <span className="font-display text-lead font-bold">
                      {boss.displayName}
                    </span>
                    <span className="text-small text-muted">
                      {met
                        ? `You ${met.wins}–${met.losses} · ${TIER_LABELS[boss.tier]}`
                        : `Not met yet · ${tierLine(boss.tier)}`}
                    </span>
                  </div>
                </div>
                {met && met.wins > 0 ? (
                  <Badge variant="accent" mono>
                    <CircleCheck aria-hidden size={14} />
                    Slain
                  </Badge>
                ) : null}
              </div>
              <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-line pt-3 text-small text-muted">
                <span>
                  {boss.lastMet === today
                    ? "Today's boss"
                    : `Last the boss on ${formatDbDay(boss.lastMet)}`}
                </span>
                <span>
                  {boss.days} day{boss.days === 1 ? "" : "s"} as boss
                </span>
              </p>
            </Card>
          );
        })}
        {emptyTiers.map((tier) => (
          <li
            key={tier}
            className="flex flex-col gap-2 rounded-panel border border-dashed border-dash bg-surface p-4 sm:p-6"
          >
            <BossMark name="" tier={tier} muted />
            <span className="text-body leading-tight font-semibold text-muted">
              A {TIER_LABELS[tier].toLowerCase()} boss
            </span>
            <span className="text-eyebrow text-muted">
              Meets you {TIER_DAYS[tier]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function RosterStats() {
  const { record } = await loadRoster();
  const wins = (record?.byBoss ?? []).reduce((n, b) => n + b.wins, 0);
  const losses = (record?.byBoss ?? []).reduce((n, b) => n + b.losses, 0);
  // Before a first finished day: the empty state below, not a row of zeros.
  if (!record || wins + losses === 0) return null;
  return (
    <div className="grid grid-cols-3 gap-2 lg:min-w-[373px]">
      <StatTile value={`${wins}–${losses}`} label="your record" accent />
      <StatTile value={String(record.bossesSlain)} label="bosses slain" />
      <StatTile
        value={`${record.streak} day${record.streak === 1 ? "" : "s"}`}
        label="streak"
      />
    </div>
  );
}

async function RosterContent() {
  const { record, bosses, week, today } = await loadRoster();
  return (
    <RosterTabs
      tabs={[
        {
          value: "mine",
          label: "My records",
          content: <MyRecords record={record} bosses={bosses} today={today} />,
        },
        {
          value: "all",
          label: "All-time",
          content: <AllTime bosses={bosses} />,
        },
        {
          value: "slayers",
          label: "Slayers",
          content: (
            <WeekCard
              week={week}
              today={today}
              headingId="rank-heading-tab"
              note={RANK_NOTE}
            />
          ),
        },
      ]}
    />
  );
}

export default function RosterPage() {
  return (
    <PageShell current="/roster" trailing={<StreakSlot />}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <PageIntro title="Boss roster">
          Every AI boss you have faced, and how humanity stacks up against each.
        </PageIntro>
        <Suspense fallback={null}>
          <RosterStats />
        </Suspense>
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <Suspense
            fallback={
              <p role="status" className="text-small text-muted">
                Loading your roster…
              </p>
            }
          >
            <RosterContent />
          </Suspense>
        </div>
        <aside
          aria-label="Your rank this week"
          className="flex min-w-0 flex-col gap-4 lg:col-span-5"
        >
          <div className="hidden lg:block">
            <Suspense fallback={null}>
              <RankAside />
            </Suspense>
          </div>
          <p className="rounded-card border border-line bg-sunken p-4 text-small text-muted">
            {SOLE_BOSS
              ? `${SOLE_BOSS.displayName} is the boss every day for now.`
              : "Weekly ladder: lightweight models Mon–Tue, balanced Wed–Fri, flagships on the weekend."}
          </p>
        </aside>
      </div>
    </PageShell>
  );
}
