import { X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { RoundProgress } from "./round-progress";

type RoundHeaderProps = {
  round: number;
  /** Per round: true won, false lost, null not played yet. */
  outcomes: (boolean | null)[];
  /** The "you vs the boss" strip (<DuelStrip />). */
  duel: ReactNode;
  quitHref?: string;
};

/** Quit, the round scorecard, and you vs the boss. No timer (DECISIONS.md). */
export function RoundHeader({
  round,
  outcomes,
  duel,
  quitHref = "/",
}: RoundHeaderProps) {
  return (
    <header className="border-faint lg:border-b">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 pt-5 lg:flex-nowrap lg:px-8 lg:py-4">
        <Link
          href={quitHref}
          aria-label="Quit to home"
          className="flex size-11 items-center justify-center rounded-tile border-[1.5px] border-line text-ink"
        >
          <X aria-hidden size={16} />
        </Link>
        <RoundProgress round={round} outcomes={outcomes} />
        {/* Its own row on phones, on the right on desktop. */}
        <div className="order-last w-full min-w-0 lg:order-none lg:w-auto lg:max-w-[40%]">
          {duel}
        </div>
      </div>
    </header>
  );
}
