import { ArrowLeft, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { DaysList } from "@/components/days/days-list";
import { EmptyState } from "@/components/game/empty-state";
import { PageIntro, PageShell } from "@/components/site/page-shell";
import { StreakSlot } from "@/components/site/streak-slot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cachedArchiveIndex } from "@/lib/archive-cache";
import { getPublicDailySet } from "@/lib/daily";
import { getDb } from "@/lib/db";
import { puzzleDay } from "@/lib/time";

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
  return <DaysList days={days} />;
}

/**
 * When the next day joins the list. Only today's game number, which the home
 * page shows too: nothing else about today is here (rule 1).
 */
async function PolicyPill() {
  await connection();
  const now = new Date();
  const set = await getPublicDailySet(getDb(), puzzleDay(now), now);
  return (
    <Badge mono variant="accent" className="min-h-8">
      <Clock aria-hidden size={16} />
      Publishes 00:00 UTC
      {set ? ` · #${set.gameNumber} hidden until midnight` : ""}
    </Badge>
  );
}

export default function PastDaysPage() {
  return (
    <PageShell current="/days" trailing={<StreakSlot />}>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col items-start gap-3">
          <PageIntro title="Past days">
            Each day&apos;s puzzles, answers and AI boss, published once the day
            is over. Human results count publicly counted games only. Days
            nobody played aren&apos;t listed.
          </PageIntro>
          <Suspense
            fallback={
              <Badge mono variant="accent" className="min-h-8">
                <Clock aria-hidden size={16} />
                Publishes 00:00 UTC
              </Badge>
            }
          >
            <PolicyPill />
          </Suspense>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="self-start md:self-end"
        >
          <Link href="/">
            <ArrowLeft aria-hidden size={18} />
            Back to Today
          </Link>
        </Button>
      </div>
      <Suspense fallback={<p className="text-muted">Loading past days…</p>}>
        <DayList />
      </Suspense>
    </PageShell>
  );
}
