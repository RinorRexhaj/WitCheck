import { CircleCheck } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { bossTitle, NAMES_ON_MAIN_SCREENS, type ModelTier } from "@/lib/game";

import { BossDetails } from "./boss-details";
import { BossMark, mainScreenMark } from "./boss-mark";

type BossCardProps = {
  gameNumber: number | string;
  boss: { displayName: string; provider: string; tier: ModelTier };
  tierLabel: string;
  dateLabel: string;
  /** Today's outcome once finished: true slain, false lost; null before. */
  beatBoss: boolean | null;
  /** True once the player has finished, so the par is no longer hidden. */
  finished: boolean;
  /** The Play button, or the finished day's result. */
  children: ReactNode;
};

/** Today's boss and the one thing to do about it. */
export function BossCard({
  gameNumber,
  boss,
  tierLabel,
  dateLabel,
  beatBoss,
  finished,
  children,
}: BossCardProps) {
  return (
    <Card
      variant="raised"
      aria-labelledby="boss-title"
      className="h-full justify-between"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-4">
            <BossMark
              name={boss.displayName}
              letters={mainScreenMark(boss.displayName)}
              tier={boss.tier}
              size="lg"
            />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="eyebrow">
                Turing Trap #{gameNumber} ·{" "}
                <span className="whitespace-nowrap">{dateLabel}</span>
              </p>
              <h2 id="boss-title" className="font-display text-h1 font-bold">
                {bossTitle(boss.displayName)}
              </h2>
              <p className="text-small text-muted">
                {tierLabel}
                {NAMES_ON_MAIN_SCREENS ? "" : " AI"}
                {finished ? "" : " · par hidden until you finish"}
              </p>
            </div>
          </div>
          {beatBoss ? (
            <Badge mono className="min-h-8">
              <CircleCheck aria-hidden size={16} />
              Boss slain
            </Badge>
          ) : null}
        </div>
        <BossDetails boss={boss} />
      </div>
      {children}
    </Card>
  );
}
