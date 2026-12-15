"use client";

import { useEffect, useState } from "react";

const SEEN_KEY = "witcheck:streak-seen";

/**
 * "Streak 3", with a small accent mark. Pulses once on the first visit
 * after the streak has grown (remembered in this browser only; nothing is
 * sent anywhere). Under reduced motion it just appears.
 */
export function StreakPill({ streak }: { streak: number }) {
  const [grew, setGrew] = useState(false);

  useEffect(() => {
    let seen = 0;
    try {
      seen = Number(window.localStorage.getItem(SEEN_KEY)) || 0;
      window.localStorage.setItem(SEEN_KEY, String(streak));
    } catch {
      return; // storage blocked: no pulse, nothing else changes
    }
    if (streak > seen) {
      const id = window.setTimeout(() => setGrew(true), 0);
      return () => window.clearTimeout(id);
    }
  }, [streak]);

  return (
    <span
      className={`flex items-center gap-1.5 rounded-full border-[1.5px] border-line px-3 py-1.5 text-small font-semibold ${grew ? "animate-pop" : ""}`}
    >
      <span aria-hidden className="size-2 rounded-full bg-accent" />
      {/* The word gives way on the narrowest phones; screen readers keep it. */}
      <span className="max-[399px]:sr-only">Streak</span> {streak}
    </span>
  );
}
