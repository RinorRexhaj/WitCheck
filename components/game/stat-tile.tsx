/** A value with its label; tiles in a row share one height. */
export function StatTile({
  value,
  label,
  accent = false,
}: {
  value: string;
  label: string;
  /** The one number that leads the row. */
  accent?: boolean;
}) {
  return (
    <div className="flex h-full min-w-0 flex-col gap-1 rounded-card border border-line bg-sunken p-3 sm:p-4">
      <span
        className={`font-mono text-metric font-bold tabular-nums max-sm:text-lead ${accent ? "text-accent" : "text-ink"}`}
      >
        {value}
      </span>
      <span className="text-small text-muted">{label}</span>
    </div>
  );
}
