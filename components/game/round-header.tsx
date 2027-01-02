import { X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { ThemeToggle } from "@/components/site/theme-toggle";

import { RoundProgress } from "./round-progress";

type RoundHeaderProps = {
  round: number;
  /** Per round: true won, false lost, null not played yet. */
  outcomes: (boolean | null)[];
  /** The "you vs the boss" strip (<DuelStrip />). */
  duel: ReactNode;
  quitHref?: string;
};

/**
 * The header while a round is played: quit and theme, the scorecard, and you
 * vs the boss. No menu, no footer and no timer (DECISIONS.md). It stays in
 * view on desktop; on phones, where it has two rows, it scrolls away.
 */
export function RoundHeader({
  round,
  outcomes,
  duel,
  quitHref = "/",
}: RoundHeaderProps) {
  return (
    <header className="z-30 border-b border-line bg-bg lg:sticky lg:top-0">
      <div className="mx-auto grid max-w-page grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 px-4 py-2 max-lg:pb-3 md:px-6 lg:grid-cols-[1fr_auto_1fr]">
        <div className="flex items-center gap-2">
          <Link
            href={quitHref}
            aria-label="Quit to home"
            className="flex size-11 shrink-0 keycap items-center justify-center rounded-card bg-surface text-ink hover:bg-chip"
          >
            <X aria-hidden size={20} />
          </Link>
          <ThemeToggle />
        </div>
        {/* Its own row on phones, in the middle on desktop. */}
        <div className="max-lg:order-last max-lg:col-span-2">
          <RoundProgress round={round} outcomes={outcomes} />
        </div>
        <div className="min-w-0 justify-self-end">{duel}</div>
      </div>
    </header>
  );
}
