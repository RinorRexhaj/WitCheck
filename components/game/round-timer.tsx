"use client";

import { useEffect, useState } from "react";

/** Time spent on the current round. Cosmetic: shown only, never sent. */
export function RoundTimer() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(
      () => setSeconds(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => window.clearInterval(id);
  }, []);
  return (
    <span className="min-w-11 text-right font-display text-base font-bold tabular-nums lg:text-lg">
      <span className="sr-only">Time on this round: </span>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}
