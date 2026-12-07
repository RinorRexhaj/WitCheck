type TugOfWarBarProps = {
  /** Text for the human side, e.g. "Today [XX]%". Humans always use the accent. */
  humansLabel: string;
  aiLabel: string;
  /** Humans' share from 0 to 1; null shows an even placeholder split. */
  humansShare: number | null;
};

/** Today's Humans vs AI balance. The labels carry the numbers, never colour alone. */
export function TugOfWarBar({
  humansLabel,
  aiLabel,
  humansShare,
}: TugOfWarBarProps) {
  const share =
    humansShare === null ? 0.5 : Math.min(1, Math.max(0, humansShare));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-xs font-semibold lg:text-[13px]">
        <span className="text-accent">{humansLabel}</span>
        <span>{aiLabel}</span>
      </div>
      <div
        role="img"
        aria-label={`${humansLabel} humans, ${aiLabel} AI`}
        className="flex h-2.5 overflow-hidden rounded-full border-[1.5px] border-line bg-surface lg:h-3"
      >
        <div className="bg-accent" style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}
