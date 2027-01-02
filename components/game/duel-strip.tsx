"use client";

import { useEffect, useState } from "react";

import { bossLabel, type ModelTier } from "@/lib/game";
import { roundPoints } from "@/lib/scoring";

import { BossMark, mainScreenMark } from "./boss-mark";
import { ROUND_REVEAL_EVENT, type RoundRevealDetail } from "./events";

/**
 * "You 2 points vs [mark] the AI boss" during play. Only your points: a running
 * boss total would add up its pass rates and give the hidden par away
 * (DECISIONS.md, 2026-12-08). Your points update as soon as a round is
 * graded. No live region: the reveal already announces each result.
 */
export function DuelStrip({
  round,
  initialPoints,
  bossName,
  bossTier,
}: {
  round: number;
  initialPoints: number;
  bossName: string;
  bossTier: ModelTier;
}) {
  const [points, setPoints] = useState(initialPoints);

  useEffect(() => {
    const onReveal = (event: Event) => {
      const { choice, correctAnswer } = (
        event as CustomEvent<RoundRevealDetail>
      ).detail;
      if (choice === correctAnswer) setPoints((p) => p + roundPoints(round));
    };
    window.addEventListener(ROUND_REVEAL_EVENT, onReveal);
    return () => window.removeEventListener(ROUND_REVEAL_EVENT, onReveal);
  }, [round]);

  return (
    <p className="flex min-h-9 max-w-full min-w-0 items-center gap-2 rounded-card border border-line bg-surface px-3 text-small">
      <span className="font-semibold whitespace-nowrap">
        You <span className="text-accent tabular-nums">{points}</span> point
        {points === 1 ? "" : "s"}
      </span>
      <span className="text-muted">vs</span>
      <BossMark
        name={bossName}
        letters={mainScreenMark(bossName)}
        tier={bossTier}
        size="sm"
      />
      <span className="truncate font-semibold max-[419px]:sr-only">
        {bossLabel(bossName)}
      </span>
    </p>
  );
}
