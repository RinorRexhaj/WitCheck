import { X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { RoundProgress } from "./round-progress";

type RoundHeaderProps = {
  round: number;
  /** Per round: true won, false lost, null not played yet. */
  outcomes: (boolean | null)[];
  /** The timer, e.g. <RoundTimer />. */
  timer: ReactNode;
  quitHref?: string;
};

/** Quit, the round scorecard, timer. */
export function RoundHeader({
  round,
  outcomes,
  timer,
  quitHref = "/",
}: RoundHeaderProps) {
  return (
    <header className="border-faint lg:border-b">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-6 px-5 pt-5 lg:px-8 lg:py-4">
        <Link
          href={quitHref}
          aria-label="Quit to home"
          className="flex size-11 items-center justify-center rounded-[10px] border-[1.5px] border-line text-ink"
        >
          <X aria-hidden size={16} />
        </Link>
        <RoundProgress round={round} outcomes={outcomes} />
        {timer}
      </div>
    </header>
  );
}
