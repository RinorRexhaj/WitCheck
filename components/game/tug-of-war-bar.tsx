type TugOfWarBarProps = {
  /** Text for the human side, e.g. "Today [XX]%". Humans always use the accent. */
  humansLabel: string;
  aiLabel: string;
  /** Humans' share from 0 to 1; null draws an empty track (no results yet). */
  humansShare: number | null;
};

/** Today's Humans vs AI balance. The labels carry the numbers, never colour alone. */
export function TugOfWarBar({
  humansLabel,
  aiLabel,
  humansShare,
}: TugOfWarBarProps) {
  const share =
    humansShare === null ? null : Math.min(1, Math.max(0, humansShare));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-xs font-semibold lg:text-[13px]">
        <span className="text-accent">{humansLabel}</span>
        {aiLabel ? <span>{aiLabel}</span> : null}
      </div>
      <div
        role="img"
        aria-label={
          share === null ? humansLabel : `${humansLabel} humans, ${aiLabel} AI`
        }
        className="relative flex h-2.5 overflow-hidden rounded-full border-[1.5px] border-line bg-surface lg:h-3"
      >
        {share === null ? (
          // No results yet: an empty track with a centre tick, never the
          // humans' accent (it would read as "humans at 50%").
          <span
            aria-hidden
            className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-faint"
          />
        ) : (
          <div
            className="bg-accent transition-[width] duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${share * 100}%` }}
          />
        )}
      </div>
    </div>
  );
}
