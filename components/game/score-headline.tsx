import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { MIN_PUBLIC_COUNT } from "@/lib/game";

type ScoreHeadlineProps = {
  label: string;
  humans: string;
  ai: string;
  /** Usually the TugOfWarBar for today. */
  children?: ReactNode;
};

/** Humans vs AI, all-time games won. Humans in the accent colour. */
export function ScoreHeadline({
  label,
  humans,
  ai,
  children,
}: ScoreHeadlineProps) {
  return (
    <Card aria-label={label}>
      <p className="eyebrow">{label}</p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <p className="flex flex-col items-start">
          <span className="font-mono text-h1 font-bold text-accent tabular-nums">
            {humans}
          </span>
          <span className="text-small font-semibold text-accent">Humans</span>
        </p>
        <span aria-hidden className="font-mono text-h2 text-muted">
          –
        </span>
        <p className="flex flex-col items-end">
          <span className="font-mono text-h1 font-bold tabular-nums">{ai}</span>
          <span className="text-small font-semibold text-muted">AI</span>
        </p>
      </div>
      {children}
    </Card>
  );
}

/** The same card before there are enough counted games to show a score. */
export function EarlyScoreHeadline({ label }: { label: string }) {
  return (
    <Card aria-label={label} className="gap-1 border-dashed border-dash">
      <p className="eyebrow">Humans vs AI</p>
      <p className="font-display text-h2 font-bold">Too early to call</p>
      <p className="text-small text-balance text-muted">
        The score starts once {MIN_PUBLIC_COUNT} finished games count. Very
        quick ones are left out.
      </p>
    </Card>
  );
}
