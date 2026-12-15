import type { ReactNode } from "react";

/**
 * An option as the player saw it: its key number, then its words, or its
 * picture (grid rounds) with the words kept for screen readers. Shared by the
 * round reveal and the results table. The thumbnail size is forced, because
 * the reveal passes the answer option's full-width grid.
 */
export function OptionBadge({
  index,
  label,
  picture,
}: {
  /** Zero-based position among the options. */
  index: number;
  label: string;
  picture?: ReactNode;
}) {
  if (!picture) return <>{`${index + 1} · ${label}`}</>;
  return (
    <span className="inline-flex items-center gap-2 align-middle">
      {index + 1}
      <span className="[&_svg]:h-10! [&_svg]:w-auto!">{picture}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
