import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { AnswerForm } from "@/components/game/answer-form";
import { EmptyState } from "@/components/game/empty-state";
import { RoundHeader } from "@/components/game/round-header";
import { getPublicDailySet } from "@/lib/daily";
import { getDb } from "@/lib/db";
import { ROUND_LABELS, ROUNDS_PER_DAY } from "@/lib/game";
import { puzzleDay } from "@/lib/time";

export const metadata: Metadata = { title: "Play" };

async function PlayContent() {
  await connection();
  const now = new Date();
  const set = await getPublicDailySet(getDb(), puzzleDay(now), now);
  const round = set?.rounds[0];

  if (!set || !round) {
    return (
      <div className="flex flex-col gap-4 pt-6">
        <h1 className="font-display text-2xl font-bold">No boss today yet</h1>
        <EmptyState
          title="Nothing to play right now"
          description="Today's puzzles have not been published. Check back soon."
          action={{ href: "/", label: "Back to home" }}
        />
      </div>
    );
  }

  // Only the public payload reaches the browser: prompt, options, assets.
  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(360px,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-10 lg:gap-y-5">
      <div className="flex flex-col gap-1 lg:col-start-2 lg:row-start-1">
        <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
          Round {round.round} / {ROUNDS_PER_DAY} ·{" "}
          {ROUND_LABELS[round.roundType]}
        </p>
        <h1 className="font-display text-2xl leading-tight font-bold lg:text-[32px]">
          {round.prompt}
        </h1>
      </div>

      <section
        aria-label="Puzzle"
        className="flex h-[250px] flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-line bg-surface lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:h-[420px] lg:rounded-[20px]"
      >
        <div
          aria-hidden
          className="h-40 w-4/5 rounded-xl border-[1.5px] border-dashed border-dash lg:h-72"
        />
        <p className="text-xs text-muted lg:text-[13px]">
          [PUZZLE AREA] Generated diagram or animation
        </p>
      </section>

      <div className="lg:col-start-2 lg:row-start-2">
        <AnswerForm round={round.round} options={round.options} />
      </div>
    </div>
  );
}

function PlayLoading() {
  return (
    <div role="status" className="flex flex-col gap-3 pt-2">
      <span className="sr-only">Loading today&apos;s round</span>
      <div className="h-[250px] rounded-2xl border-[1.5px] border-dashed border-dash" />
    </div>
  );
}

export default function PlayPage() {
  return (
    <>
      <RoundHeader round={1} timerLabel="[0:00]" />
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1200px] flex-col px-5 pt-3 pb-6 lg:px-8 lg:pt-10 lg:pb-10"
      >
        <Suspense fallback={<PlayLoading />}>
          <PlayContent />
        </Suspense>
      </main>
    </>
  );
}
