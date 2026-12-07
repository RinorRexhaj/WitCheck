"use client";

import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";

import { roundPoints } from "@/lib/scoring";

import { ROUND_REVEAL_EVENT, type RoundRevealDetail } from "./events";

/**
 * The run as a scorecard: finished rounds show ✓ (filled accent) or ✕
 * (outlined ink), never colour alone; the current round breathes; round 5 is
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
      className="flex items-center gap-1.5 lg:gap-2"
    >
      {marks.map((mark, index) => {
        const double = roundPoints(index + 1) > 1;
        const current = index === round - 1 && mark === null;
        return (
          <span
            key={index}
            aria-hidden
            className={[
              "flex h-5 items-center justify-center rounded-[6px] text-[10px] font-bold transition-colors duration-200",
              double ? "w-12 lg:w-16" : "w-7 lg:w-10",
              mark === true
                ? "bg-accent text-bg"
                : mark === false
                  ? "border-[1.5px] border-ink text-ink"
                  : current
                    ? "animate-[pulse_1.2s_ease-in-out_infinite] border-[1.5px] border-ink text-muted"
                    : "bg-faint text-muted",
            ].join(" ")}
          >
            {mark === true ? (
              <Check size={12} strokeWidth={3.5} />
            ) : mark === false ? (
              <X size={12} strokeWidth={3.5} />
            ) : double ? (
              "×2"
            ) : null}
          </span>
        );
      })}
    </div>
  );
}
