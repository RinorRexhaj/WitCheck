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
      <div className="flex justify-between text-eyebrow font-semibold lg:text-small">
        <span className="text-accent">{humansLabel}</span>
        {aiLabel ? <span>{aiLabel}</span> : null}
      </div>
      <div
        role="img"
        aria-label={
          share === null ? humansLabel : `${humansLabel} humans, ${aiLabel} AI`
        }
        className="relative flex h-3 overflow-hidden rounded-full border border-control bg-chip"
      >
        {share === null ? (
          // No results yet: an empty track with a centre tick, never the
          // humans' accent (it would read as "humans at 50%").
          <span
            aria-hidden
            className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-dash"
          />
        ) : (
          <div
            className="w-full origin-left bg-accent transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${share})` }}
          />
        )}
      </div>
    </div>
  );
}
