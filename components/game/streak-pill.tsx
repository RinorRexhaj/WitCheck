"use client";

import { Flame } from "lucide-react";
import { useEffect, useState } from "react";

const SEEN_KEY = "witcheck:streak-seen";

/**
 * "Streak 3", with a small flame. Pulses once on the first visit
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
      className={`flex min-h-9 items-center gap-1.5 rounded-full bg-chip px-3 text-eyebrow font-semibold whitespace-nowrap text-ink ${grew ? "animate-pop" : ""}`}
    >
      <Flame
        aria-hidden
        size={16}
        className="text-accent"
        fill="currentColor"
      />
      {/* The word gives way on the narrowest phones; screen readers keep it. */}
      <span className="max-[399px]:sr-only">Streak</span>{" "}
      <span className="tabular-nums">{streak}</span>
    </span>
  );
}
