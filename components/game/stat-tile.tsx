/** A value with its label. */
export function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border-[1.5px] border-line bg-surface p-3 lg:rounded-[14px] lg:p-3.5">
      <span className="font-display text-[22px] font-bold lg:text-2xl">
        {value}
      </span>
      <span className="text-xs text-muted lg:text-[13px]">{label}</span>
    </div>
  );
}
