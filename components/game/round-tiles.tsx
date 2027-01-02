import { Check, X } from "lucide-react";

import { roundPoints } from "@/lib/scoring";

/**
 * Your five rounds as tiles: filled with a tick for won, outlined with a
 * cross for lost. Round 5 counts double and says ×2.
 */
export function RoundTiles({ rounds }: { rounds: boolean[] }) {
  return (
    <ol aria-label="Your rounds" className="grid grid-cols-5 gap-2">
      {rounds.map((won, index) => {
        const double = roundPoints(index + 1) > 1;
        return (
          <li
            key={index}
            className={`flex min-h-10 items-center justify-center gap-1 rounded-small font-mono text-eyebrow font-semibold ${
              won
                ? double
                  ? "bg-accent-soft text-accent-soft-fg"
                  : "bg-btn text-btn-fg"
                : "border border-control text-ink"
            }`}
          >
            {won ? (
              <Check aria-hidden size={14} strokeWidth={3} />
            ) : (
              <X aria-hidden size={14} strokeWidth={3} />
            )}
            <span aria-hidden>{double ? "×2" : `R${index + 1}`}</span>
            <span className="sr-only">
              Round {index + 1}
              {double ? " (double points)" : ""}: {won ? "won" : "lost"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
