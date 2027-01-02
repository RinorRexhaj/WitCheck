import type { ReactNode } from "react";

/**
 * An option's key number in a small box, like the keys on the options: a
 * bare "1" next to an answer that is itself a number ("1 · 2") can't be told
 * apart. Screen readers hear "option 1" instead.
 */
export function OptionKey({ number }: { number: number | string }) {
  return (
    <>
      <span
        aria-hidden
        className="mr-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-small border border-current px-1 align-middle text-eyebrow leading-none font-semibold"
      >
        {number}
      </span>
      <span className="sr-only">option {number}</span>
    </>
  );
}

/**
 * An option as the player saw it: its key number, then its words, or its
 * picture (grid rounds), which the key number names for screen readers.
 * Shared by the round reveal, the results table and the archive. The
 * thumbnail size is forced, because the reveal passes the answer option's
 * full-width grid.
 */
export function OptionBadge({
  index,
  label,
  picture,
}: {
  /** Zero-based position among the options. */
  index: number;
  /** The answer's words; not used when there is a picture. */
  label: string;
  picture?: ReactNode;
}) {
  if (!picture)
    return (
      // One block, so a line never ends between the key and its answer.
      <span className="inline-block">
        <OptionKey number={index + 1} />
        <span className="sr-only">:</span> {label}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-2 align-middle">
      <OptionKey number={index + 1} />
      <span className="[&_svg]:h-10! [&_svg]:w-auto!">{picture}</span>
    </span>
  );
}
