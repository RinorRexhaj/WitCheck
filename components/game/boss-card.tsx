type BossCardProps = {
  gameNumber: number | string;
  bossName: string;
  tierLabel: string;
  dateLabel?: string;
  /** Extra detail after the tier, e.g. "reasoning on". */
  detail?: string;
  headingLevel?: "h1" | "h2";
};

/** Today's boss: model mark placeholder, name, tier, "par hidden". */
export function BossCard({
  gameNumber,
  bossName,
  tierLabel,
  dateLabel,
  detail,
  headingLevel = "h1",
}: BossCardProps) {
  const Heading = headingLevel;
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border-[1.5px] border-line bg-surface px-4 py-3.5 lg:gap-4.5 lg:rounded-[20px] lg:p-6">
      <div
        aria-hidden
        className="size-[52px] shrink-0 rounded-xl border-[1.5px] border-dashed border-dash lg:size-20 lg:rounded-2xl"
      />
      <div className="flex min-w-0 flex-col gap-0.5 lg:gap-1">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase lg:text-xs">
          Turing Trap #{gameNumber} · Today&apos;s boss
          {dateLabel ? ` · ${dateLabel}` : ""}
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
