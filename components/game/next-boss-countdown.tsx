"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * "Next rounds in 5:12:09" (not "boss": the same model can play every day). The server computes the time left until 00:00 UTC
 * from its own clock (CLAUDE.md rule 2); the browser only counts that delta
 * down, once a second, with no live region.
 */
export function NextBossCountdown({
  msUntilReset,
  className = "",
  timeClassName = "font-mono font-semibold text-ink tabular-nums",
}: {
  msUntilReset: number;
  className?: string;
  /** The time itself, e.g. large on the results page. */
  timeClassName?: string;
}) {
  const [left, setLeft] = useState(msUntilReset);

  useEffect(() => {
    const end = performance.now() + msUntilReset;
    const id = window.setInterval(
      () => setLeft(Math.max(0, end - performance.now())),
      1000,
    );
    return () => window.clearInterval(id);
  }, [msUntilReset]);

  if (left <= 0)
    return (
      <p className={className}>
        New rounds are here.{" "}
        <Link href="/" className="font-semibold text-ink">
          Play them
        </Link>
      </p>
    );
  const s = Math.floor(left / 1000);
  return (
    <p className={className}>
      Next rounds in{" "}
      <span className={timeClassName}>
        {Math.floor(s / 3600)}:{pad(Math.floor((s % 3600) / 60))}:{pad(s % 60)}
      </span>
    </p>
  );
}
