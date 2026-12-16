import { bossTitle, NAMES_ON_MAIN_SCREENS, type ModelTier } from "@/lib/game";

import { BossDetails } from "./boss-details";
import { BossMark, mainScreenMark } from "./boss-mark";

type BossCardProps = {
  gameNumber: number | string;
  boss: { displayName: string; provider: string; tier: ModelTier };
  tierLabel: string;
  dateLabel?: string;
  /** Extra detail after the tier, e.g. "reasoning on". */
  detail?: string;
  headingLevel?: "h1" | "h2";
};

/** Today's boss: its mark, title, tier, "par hidden", and which AI it is. */
export function BossCard({
  gameNumber,
  boss,
  tierLabel,
  dateLabel,
  detail,
  headingLevel = "h1",
}: BossCardProps) {
  const Heading = headingLevel;
  return (
    <div className="flex flex-col gap-2 rounded-card border-[1.5px] border-line bg-surface px-4 py-3.5 lg:rounded-panel lg:p-6">
      <div className="flex items-center gap-3.5 lg:gap-4.5">
        <BossMark
          name={boss.displayName}
          letters={mainScreenMark(boss.displayName)}
          tier={boss.tier}
          size="lg"
        />
        <div className="flex min-w-0 flex-col gap-0.5 lg:gap-1">
          <p className="text-micro font-semibold tracking-[0.08em] text-muted uppercase lg:text-xs">
            Turing Trap #{gameNumber}
            {NAMES_ON_MAIN_SCREENS ? " · Today’s boss" : null}
            {dateLabel ? (
              <span className="whitespace-nowrap"> · {dateLabel}</span>
            ) : null}
          </p>
          <Heading className="font-display text-h2 leading-tight font-bold lg:text-display lg:leading-none">
            {bossTitle(boss.displayName)}
          </Heading>
          <p className="text-xs text-muted lg:text-sm">
            {tierLabel}
            {NAMES_ON_MAIN_SCREENS ? "" : " AI"}
            {detail ? ` · ${detail}` : ""} · par hidden until you finish
          </p>
        </div>
      </div>
      <BossDetails boss={boss} />
    </div>
  );
}
