import type { ModelTier } from "@/lib/game";

import { BossMark } from "./boss-mark";

type BossCardProps = {
  gameNumber: number | string;
  bossName: string;
  tier: ModelTier;
  tierLabel: string;
  dateLabel?: string;
  /** Extra detail after the tier, e.g. "reasoning on". */
  detail?: string;
  headingLevel?: "h1" | "h2";
};

/** Today's boss: its mark, name, tier, "par hidden". */
export function BossCard({
  gameNumber,
  bossName,
  tier,
  tierLabel,
  dateLabel,
  detail,
  headingLevel = "h1",
}: BossCardProps) {
  const Heading = headingLevel;
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border-[1.5px] border-line bg-surface px-4 py-3.5 lg:gap-4.5 lg:rounded-[20px] lg:p-6">
      <BossMark name={bossName} tier={tier} size="lg" />
      <div className="flex min-w-0 flex-col gap-0.5 lg:gap-1">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase lg:text-xs">
          Turing Trap #{gameNumber} · Today&apos;s boss
          {dateLabel ? (
            <span className="whitespace-nowrap"> · {dateLabel}</span>
          ) : null}
        </p>
        <Heading className="font-display text-[26px] leading-tight font-bold lg:text-[44px] lg:leading-none">
          {bossName}
        </Heading>
        <p className="text-xs text-muted lg:text-sm">
          {tierLabel}
          {detail ? ` · ${detail}` : ""} · par hidden until you finish
        </p>
      </div>
    </div>
  );
}
