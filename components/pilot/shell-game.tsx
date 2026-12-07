"use client";

import { useEffect, useState } from "react";

import type { ShellAsset } from "@/lib/puzzles/assets";

export const SHELL_DONE_EVENT = "witcheck:shell-done";

const SPACING = 96;

/**
 * Plays the shell game once: the coin is shown under its cup, the cups are
 * lowered and swapped, and the tray may be turned half a turn. Slower when
 * the player prefers reduced motion. Announces when it has finished so the
 * answers can be enabled.
 */
export function ShellGame({ asset }: { asset: ShellAsset }) {
  // slotOf[cup] = the position (0 left, 1 middle, 2 right) where that cup is now.
  const [slotOf, setSlotOf] = useState([0, 1, 2]);
  const [coinVisible, setCoinVisible] = useState(true);
  const [turned, setTurned] = useState(false);
  const [status, setStatus] = useState("Watch the coin.");

  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    // Keep in step with the motion-reduce duration classes below.
    const stepMs = reduced ? 1100 : 550;
    const timers: number[] = [];
    const at = (ms: number, run: () => void) =>
      timers.push(window.setTimeout(run, ms));
    let t = 1600;
    at(t, () => {
      setCoinVisible(false);
      setStatus("The cups are moving.");
    });
    t += 400;
    asset.swaps.forEach(([a, b]) => {
      at(t, () =>
        setSlotOf((current) =>
          current.map((slot) => (slot === a ? b : slot === b ? a : slot)),
        ),
      );
      t += stepMs + 150;
    });
    if (asset.trayRotation === "half-turn") {
      at(t, () => {
        setTurned(true);
        setStatus("The tray is turned half a turn.");
      });
      t += stepMs * 2 + 200;
    }
    at(t, () => {
      setStatus("Which cup hides the coin?");
      window.dispatchEvent(new Event(SHELL_DONE_EVENT));
    });
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [asset]);

  return (
    <div className="flex flex-col items-center gap-3">
      <p role="status" aria-live="polite" className="text-sm text-muted">
        {status}
      </p>
      <div
        className="relative h-28 w-[288px] transition-transform duration-[1100ms] motion-reduce:duration-[2200ms]"
        style={{
          transform: turned ? "rotateY(180deg)" : undefined,
          perspective: "800px",
        }}
        aria-hidden
      >
        {[0, 1, 2].map((cup) => (
          <div
            key={cup}
            className="absolute top-0 flex w-24 flex-col items-center transition-transform duration-[550ms] motion-reduce:duration-[1100ms]"
            style={{
              transform: `translateX(${slotOf[cup]! * SPACING}px)`,
            }}
          >
            <svg
              width="72"
              height="80"
              viewBox="0 0 72 80"
              className="text-ink"
            >
              <path
                d="M14 8 h44 l10 64 h-64 z"
                className="fill-surface"
                stroke="currentColor"
                strokeWidth="2"
              />
              <ellipse
                cx="36"
                cy="8"
                rx="22"
                ry="5"
                className="fill-surface"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
            {cup === asset.start && coinVisible ? (
              <span className="mt-1 size-4 rounded-full bg-accent" />
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
