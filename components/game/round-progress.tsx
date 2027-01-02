"use client";

import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";

import { roundPoints } from "@/lib/scoring";

import { ROUND_REVEAL_EVENT, type RoundRevealDetail } from "./events";

/**
 * The run as a scorecard: finished rounds show ✓ (filled accent) or ✕
 * (outlined ink), never colour alone; the current round has a solid edge; round 5 is
 * wider and marked ×2. The current round's mark appears as soon as the
 * server grades it.
 */
export function RoundProgress({
  round,
  outcomes,
}: {
  /** The round being played (1-based). */
  round: number;
  /** Per round: true won, false lost, null not played yet. */
  outcomes: (boolean | null)[];
}) {
  const [marks, setMarks] = useState(outcomes);

  useEffect(() => {
    const onReveal = (event: Event) => {
      const { choice, correctAnswer } = (
        event as CustomEvent<RoundRevealDetail>
      ).detail;
      setMarks((current) =>
        current.map((mark, index) =>
          index === round - 1 ? choice === correctAnswer : mark,
        ),
      );
    };
    window.addEventListener(ROUND_REVEAL_EVENT, onReveal);
    return () => window.removeEventListener(ROUND_REVEAL_EVENT, onReveal);
  }, [round]);

  const won = marks.filter((m) => m === true).length;
  return (
    <div
      role="progressbar"
      aria-label="Round progress"
      aria-valuemin={1}
      aria-valuemax={marks.length}
      aria-valuenow={round}
      aria-valuetext={`Round ${round} of ${marks.length}, ${won} won so far`}
      className="flex items-center gap-1"
    >
      {marks.map((mark, index) => {
        const double = roundPoints(index + 1) > 1;
        const current = index === round - 1 && mark === null;
        return (
          <span
            key={index}
            aria-hidden
            className={[
              "flex h-7 items-center justify-center rounded-small font-mono text-eyebrow font-semibold transition-colors duration-150",
              double
                ? "flex-[1.3] lg:w-14 lg:flex-none"
                : "flex-1 lg:w-11 lg:flex-none",
              mark === true
                ? "bg-btn text-btn-fg"
                : mark === false
                  ? "border border-ink text-ink"
                  : current
                    ? "border border-ink bg-chip text-ink"
                    : "border border-line bg-surface text-muted",
            ].join(" ")}
          >
            {mark === true ? (
              <Check size={14} strokeWidth={3} />
            ) : mark === false ? (
              <X size={14} strokeWidth={3} />
            ) : double ? (
              "×2"
            ) : null}
          </span>
        );
      })}
    </div>
  );
}
