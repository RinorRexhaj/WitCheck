"use client";

import { useSyncExternalStore } from "react";

import type { GameTally, StatsResponse } from "@/lib/contracts/api";
import { MIN_PUBLIC_COUNT } from "@/lib/game";

import { EarlyScoreHeadline, ScoreHeadline } from "./score-headline";
import { TugOfWarBar } from "./tug-of-war-bar";

/** How often the live numbers refresh; /api/stats is cached for 15 s. */
export const POLL_MS = 20_000;

type Games = StatsResponse["games"];

/**
 * One shared poll of /api/stats for every live component on the page (the
 * results page mounts a phone and a desktop copy), running only while the tab
 * is visible (review L6). The last numbers are dropped when nothing is
 * subscribed, so the next page starts from its own server-rendered numbers.
 */
const listeners = new Set<() => void>();
let latest: Games | null = null;
let timer: number | undefined;

async function refresh() {
  try {
    const response = await fetch("/api/stats");
    if (!response.ok) return;
    latest = ((await response.json()) as StatsResponse).games;
    for (const listener of listeners) listener();
  } catch {
    // Offline or a blip: keep the last numbers.
  }
}

function onVisibility() {
  window.clearInterval(timer);
  timer = undefined;
  if (document.visibilityState !== "visible") return;
  void refresh();
  timer = window.setInterval(() => void refresh(), POLL_MS);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    document.addEventListener("visibilitychange", onVisibility);
    if (document.visibilityState === "visible")
      timer = window.setInterval(() => void refresh(), POLL_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    document.removeEventListener("visibilitychange", onVisibility);
    window.clearInterval(timer);
    timer = undefined;
    latest = null;
  };
}

/**
 * Finished games, starting from the server-rendered numbers and refreshed
 * from the shared poll. No live region: screen readers aren't interrupted.
 */
function useLiveGames(initial: Games): Games {
  const live = useSyncExternalStore(
    subscribe,
    () => latest,
    () => null,
  );
  return live ?? initial;
}

/** Humans' share, or null until there are enough games to mean something. */
const share = ({ beat, lost }: GameTally) =>
  beat + lost < MIN_PUBLIC_COUNT ? null : beat / (beat + lost);
const enough = ({ beat, lost }: GameTally) => beat + lost >= MIN_PUBLIC_COUNT;
const pct = (value: number) => Math.round(100 * value);
const fmt = (n: number) => n.toLocaleString("en-US");

const HEADLINE_LABEL = "Humans vs AI · all-time games won";

/**
 * Home: all-time games won by each side, with today's tug-of-war. Until
 * enough games are finished, one line says so instead of dashes and an empty
 * bar; the poll swaps in the score when the numbers arrive.
 */
export function LiveScoreHeadline({
  initial,
  bossName,
}: {
  initial: Games;
  /** Null on a day with no boss, or while the main screens don't name it. */
  bossName: string | null;
}) {
  const games = useLiveGames(initial);
  const today = share(games.today);
  const label = bossName === null ? "Today" : `Today vs ${bossName}`;
  if (!enough(games.allTime))
    return <EarlyScoreHeadline label={HEADLINE_LABEL} />;
  return (
    <ScoreHeadline
      label={HEADLINE_LABEL}
      humans={fmt(games.allTime.beat)}
      ai={fmt(games.allTime.lost)}
    >
      <TugOfWarBar
        humansLabel={
          today === null
            ? `${label}: results after the first few games`
            : `${label} ${pct(today)}%`
        }
        aiLabel={today === null ? "" : `${100 - pct(today)}%`}
        humansShare={today}
      />
    </ScoreHeadline>
  );
}

/** Results: today's tug-of-war on its own. */
export function LiveTugOfWar({ initial }: { initial: Games }) {
  const today = share(useLiveGames(initial).today);
  return (
    <TugOfWarBar
      humansLabel={
        today === null
          ? "Today: results after the first few games"
          : `Humans ${pct(today)}%`
      }
      aiLabel={today === null ? "" : `AI ${100 - pct(today)}%`}
      humansShare={today}
    />
  );
}
