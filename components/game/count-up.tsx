"use client";

import { useEffect, useState } from "react";

/**
 * A number that counts up from 0 once, for the end-of-run score. The final
 * value is in the HTML from the start (screen readers and no-JS see it);
 * the count only runs when motion is welcome. No live region.
 */
export function CountUp({
  value,
  durationMs = 600,
  delayMs = 0,
}: {
  value: number;
  durationMs?: number;
  delayMs?: number;
}) {
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now + delayMs;
      const t = Math.min(1, Math.max(0, (now - start) / durationMs));
      // ease-out cubic
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame((now) => {
      setShown(0);
      tick(now);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, durationMs, delayMs]);

  return <span className="tabular-nums">{shown}</span>;
}
