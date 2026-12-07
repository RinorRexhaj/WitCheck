import { X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { ROUNDS_PER_DAY } from "@/lib/game";

type RoundHeaderProps = {
  round: number;
  totalRounds?: number;
  /** The timer, e.g. <RoundTimer />. */
  timer: ReactNode;
  quitHref?: string;
};

/** Quit, 5-segment progress, timer. */
export function RoundHeader({
  round,
  totalRounds = ROUNDS_PER_DAY,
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
        <div
          role="progressbar"
          aria-label="Round progress"
          aria-valuemin={1}
          aria-valuemax={totalRounds}
          aria-valuenow={round}
          aria-valuetext={`Round ${round} of ${totalRounds}`}
          className="flex gap-1.5 lg:gap-2"
        >
          {Array.from({ length: totalRounds }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 w-7 rounded-[3px] lg:w-10 ${index < round ? "bg-ink" : "bg-faint"}`}
            />
          ))}
        </div>
        {timer}
      </div>
    </header>
  );
}
