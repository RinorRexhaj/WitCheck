import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { EmptyState } from "@/components/game/empty-state";
import { SiteHeader } from "@/components/site/site-header";
import { cachedArchiveIndex } from "@/lib/archive-cache";
import { TIER_LABELS } from "@/lib/game";
import { formatDbDay, puzzleDay } from "@/lib/time";

export const metadata: Metadata = {
  title: "Past days",
  description:
    "Finished Turing Trap days: the AI boss, its score and how people did, with each puzzle and answer.",
  alternates: { canonical: "/days" },
};

async function DayList() {
  await connection(); // "today" comes from the request time (rule 2)
  const days = await cachedArchiveIndex(puzzleDay(new Date()));
  if (days.length === 0)
    return (
      <EmptyState
        title="No finished days yet"
        description="A day joins this list once it's over, at 00:00 UTC, if someone played it."
      />
    );
  return (
    <ul className="flex flex-col gap-2">
      {days.map((d) => (
        <li key={d.gameNumber}>
          <Link
            href={`/days/${d.gameNumber}`}
            className="flex min-h-11 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-card border-[1.5px] border-line bg-surface px-4 py-3 no-underline"
          >
            <span className="font-semibold text-ink">
              Turing Trap #{d.gameNumber} · {formatDbDay(d.day)}
            </span>
            <span className="text-small text-muted">
              vs {d.boss.displayName} ({TIER_LABELS[d.boss.tier]}) · par {d.par}{" "}
              ·{" "}
              {d.humans === null
                ? "too few games to call"
                : d.humans.beat > d.humans.lost
                  ? `humans won ${d.humans.beat}–${d.humans.lost}`
                  : `the boss won ${d.humans.lost}–${d.humans.beat}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function PastDaysPage() {
  return (
    <>
      <SiteHeader current="/days" />
      <main
        id="main"
        className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 pt-6 pb-10 lg:px-8 lg:pt-10"
      >
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-h2 font-bold lg:text-4xl">
            Past days
          </h1>
          <p className="text-muted">
            Each day&apos;s puzzles, answers and AI boss, published once the day
            is over at 00:00 UTC. Human results count publicly counted games
            only. Days nobody played aren&apos;t listed.
          </p>
        </div>
        <Suspense fallback={<p className="text-muted">Loading past days…</p>}>
          <DayList />
        </Suspense>
      </main>
    </>
  );
}
