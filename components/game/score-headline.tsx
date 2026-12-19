import type { ReactNode } from "react";

import { MIN_PUBLIC_COUNT } from "@/lib/game";

type ScoreHeadlineProps = {
  label: string;
  humans: string;
  ai: string;
  /** Usually the TugOfWarBar for today. */
  children?: ReactNode;
};

/** Humans vs AI, all-time rounds won. Humans in the accent colour. */
export function ScoreHeadline({
  label,
  humans,
  ai,
  children,
}: ScoreHeadlineProps) {
  return (
    <section
      aria-label={label}
      className="flex flex-col gap-3 rounded-card border-[1.5px] border-line bg-surface px-4 py-[18px] lg:gap-[18px] lg:rounded-panel lg:p-6"
    >
      <p className="text-center text-micro font-semibold tracking-[0.08em] text-muted uppercase lg:text-xs">
        {label}
      </p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2.5 lg:gap-4">
        <p className="flex flex-col items-start gap-0.5">
          <span className="font-display text-4xl leading-none font-bold text-accent lg:text-score">
            {humans}
          </span>
          <span className="text-small font-semibold text-accent lg:text-body">
            Humans
          </span>
        </p>
        <span
          aria-hidden
          className="pb-[18px] font-display text-2xl text-muted lg:pb-6 lg:text-h1"
        >
          –
        </span>
        <p className="flex flex-col items-end gap-0.5">
          <span className="font-display text-4xl leading-none font-bold lg:text-score">
            {ai}
          </span>
          <span className="text-small font-semibold lg:text-body">AI</span>
        </p>
      </div>
      {children ? (
        <div className="border-t border-faint pt-3 lg:pt-3.5">{children}</div>
      ) : null}
    </section>
  );
}

/** The same card before there are enough counted games to show a score. */
export function EarlyScoreHeadline({ label }: { label: string }) {
  return (
    <section
      aria-label={label}
      className="flex h-full flex-col items-center justify-center gap-1 rounded-card border-[1.5px] border-dashed border-dash px-4 py-[18px] text-center lg:rounded-panel lg:p-6"
    >
      <p className="text-micro font-semibold tracking-[0.08em] text-muted uppercase lg:text-xs">
        Humans vs AI
      </p>
      <p className="font-display text-h2 leading-tight font-bold lg:text-h1">
        Too early to call
      </p>
      <p className="text-small text-balance text-muted lg:text-body">
        The score starts once {MIN_PUBLIC_COUNT} finished games count. Very
        quick ones are left out.
      </p>
    </section>
  );
}
