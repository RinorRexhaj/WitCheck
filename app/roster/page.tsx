import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { RosterTabs } from "@/components/game/roster-tabs";
import { StatTile } from "@/components/game/stat-tile";
import { EmptyState } from "@/components/game/empty-state";
import { SiteHeader } from "@/components/site/site-header";
import { getDb } from "@/lib/db";
import { TIER_DAYS, TIER_LABELS, type ModelTier } from "@/lib/game";
import { getPlayerId } from "@/lib/player-server";
import { loadPlayerRecord, type PlayerRecord } from "@/lib/results";
import { puzzleDay } from "@/lib/time";

export const metadata: Metadata = { title: "Boss roster" };

const BOSSES: { name: string; tier: ModelTier }[] = [
  { name: "[FLAGSHIP MODEL A]", tier: "flagship" },
  { name: "[FLAGSHIP MODEL B]", tier: "flagship" },
  { name: "[BALANCED MODEL A]", tier: "balanced" },
  { name: "[BALANCED MODEL B]", tier: "balanced" },
  { name: "[LIGHTWEIGHT MODEL]", tier: "lightweight" },
];

function BossList({ recordLabel }: { recordLabel: string }) {
  return (
    <>
      <ul className="flex flex-col gap-2 lg:hidden">
        {BOSSES.map((boss) => (
          <li
            key={boss.name}
            className="flex items-center gap-3 rounded-[14px] border-[1.5px] border-line bg-surface p-3"
          >
            <span
              aria-hidden
              className="size-11 shrink-0 rounded-[10px] border-[1.5px] border-dashed border-dash"
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{boss.name}</span>
              <span className="text-xs text-muted">
                {TIER_LABELS[boss.tier]} · {TIER_DAYS[boss.tier]}
              </span>
            </span>
            <span className="flex flex-col items-end gap-0.5">
              <span className="font-display text-base font-bold">[W]–[L]</span>
              <span className="text-[11px] text-muted">humanity [XX]%</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-2xl border-[1.5px] border-line bg-surface lg:block">
        <table className="w-full min-w-[600px] text-left text-[15px]">
          <thead>
            <tr className="border-b border-faint text-[11px] tracking-[0.06em] text-muted uppercase">
              <th className="px-[18px] py-3 font-semibold">Model</th>
              <th className="px-3 py-3 font-semibold">Tier · days</th>
              <th className="px-3 py-3 font-semibold">{recordLabel}</th>
              <th className="px-3 py-3 font-semibold">Humanity win rate</th>
              <th className="px-3 py-3 font-semibold">Last met</th>
            </tr>
          </thead>
          <tbody>
            {BOSSES.map((boss) => (
              <tr
                key={boss.name}
                className="border-b border-faint last:border-b-0"
              >
                <th scope="row" className="px-[18px] py-3 font-semibold">
                  {boss.name}
                </th>
                <td className="px-3 py-3 text-muted">
                  {TIER_LABELS[boss.tier]} · {TIER_DAYS[boss.tier]}
                </td>
                <td className="px-3 py-3 font-display font-bold">[W]–[L]</td>
                <td className="px-3 py-3">[XX]%</td>
                <td className="px-3 py-3 text-muted">[DATE]</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Your record against each boss you have met (real data). */
function MyRecords({ record }: { record: PlayerRecord | null }) {
  if (!record || record.byBoss.length === 0) {
    return (
      <EmptyState
        title="No bosses met yet"
        description="Finish a day's five rounds to add its boss to your roster."
        action={{ href: "/play", label: "Play today's rounds" }}
      />
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {record.byBoss.map((boss) => (
        <li
          key={boss.modelId}
          className="flex items-center gap-3 rounded-[14px] border-[1.5px] border-line bg-surface p-3 lg:px-[18px]"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[15px] font-semibold">
              {boss.displayName}
            </span>
            <span className="text-xs text-muted">
              {TIER_LABELS[boss.tier]} · {TIER_DAYS[boss.tier]}
            </span>
          </span>
          <span className="flex flex-col items-end gap-0.5">
            <span className="font-display text-base font-bold">
              {boss.wins}–{boss.losses}
            </span>
            <span className="text-[11px] text-muted">your wins–losses</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

async function RosterContent() {
  await connection();
  const record = await loadPlayerRecord(
    getDb(),
    await getPlayerId(),
    puzzleDay(),
  );
  const wins = record?.byBoss.reduce((n, b) => n + b.wins, 0) ?? 0;
  const losses = record?.byBoss.reduce((n, b) => n + b.losses, 0) ?? 0;
  return (
    <>
      <div className="grid grid-cols-3 gap-2 lg:gap-3">
        <StatTile value={`${wins}–${losses}`} label="your record" />
        <StatTile
          value={String(record?.bossesSlain ?? 0)}
          label="bosses slain"
        />
        <StatTile value={String(record?.streak ?? 0)} label="day streak" />
      </div>
      <RosterTabs
        tabs={[
          {
            value: "mine",
            label: "My records",
            content: <MyRecords record={record} />,
          },
          {
            value: "all",
            label: "All-time",
            content: <BossList recordLabel="Everyone" />,
          },
          {
            value: "slayers",
            label: "Slayers",
            content: (
              <div className="flex flex-col gap-2">
                <h2 className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
                  Boss-slayer leaderboard · this week
                </h2>
                <Leaderboard />
              </div>
            ),
          },
        ]}
      />
    </>
  );
}

function Leaderboard() {
  return (
    <ol className="overflow-hidden rounded-2xl border-[1.5px] border-line bg-surface">
      {[1, 2, 3, 4, 5].map((rank) => (
        <li
          key={rank}
          className="flex items-center gap-3 border-b border-faint px-4 py-3 text-sm last:border-b-0"
        >
          <span className="w-6 font-bold">{rank}</span>
          <span className="flex-1">[PLAYER]</span>
          <span className="font-semibold">[N] slain</span>
        </li>
      ))}
    </ol>
  );
}

const ladderNote = (
  <p className="rounded-[14px] border-[1.5px] border-dashed border-dash p-3 text-[13px] leading-[1.45] text-muted lg:p-3.5 lg:text-sm">
    Weekly ladder: lightweight models Mon–Tue, balanced Wed–Fri, flagships on
    the weekend.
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
          <h1 className="font-display text-[22px] font-bold lg:text-4xl">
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
          aria-label="Leaderboard"
          className="hidden min-w-0 flex-col gap-4 lg:flex lg:flex-[1_1_300px]"
        >
          <h2 className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
            Boss-slayer leaderboard · this week
          </h2>
          <Leaderboard />
          {ladderNote}
        </aside>
      </main>
    </>
  );
}
