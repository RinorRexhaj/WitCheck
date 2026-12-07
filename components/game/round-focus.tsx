"use client";

import { useEffect } from "react";

/** The id of the round's `<h1>` (it has `tabIndex={-1}`). */
export const ROUND_HEADING_ID = "round-heading";

/**
 * Brings a new round into view: scrolls to the top (smoothly unless the
 * player prefers reduced motion) and moves focus to the round's heading, so
 * keyboard and screen-reader users start every round in the same place and
 * the "Double points" cue is never off-screen. Render it keyed by round.
 */
export function RoundFocus({ round }: { round: number }) {
  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    // The first round keeps the browser's normal focus on page load.
    if (round > 1)
      document.getElementById(ROUND_HEADING_ID)?.focus({ preventScroll: true });
  }, [round]);
  return null;
}
