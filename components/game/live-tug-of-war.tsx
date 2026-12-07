"use client";

import { useEffect, useState } from "react";

import type { GameTally, StatsResponse } from "@/lib/contracts/api";

import { ScoreHeadline } from "./score-headline";
import { TugOfWarBar } from "./tug-of-war-bar";

/** How often the live numbers refresh; /api/stats is cached for 15 s. */
export const POLL_MS = 20_000;

type Games = StatsResponse["games"];

/**
 * Finished games, starting from the server-rendered numbers and refreshed
 * from /api/stats every 20 s while the tab is visible. A failed fetch keeps
 * the last numbers. No live region: screen readers aren't interrupted.
 */
function useLiveGames(initial: Games): Games {
  const [games, setGames] = useState(initial);
  useEffect(() => {
    let timer: number | undefined;
    const refresh = async () => {
      try {
        const response = await fetch("/api/stats");
        if (response.ok)
          setGames(((await response.json()) as StatsResponse).games);
      } catch {
        // Offline or a blip: keep the last numbers.
      }
    };
    const start = () => {
      window.clearInterval(timer);
      timer = window.setInterval(() => void refresh(), POLL_MS);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void refresh();
        start();
      } else {
        window.clearInterval(timer);
      }
    };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  return games;
}

const share = ({ beat, lost }: GameTally) =>
  beat + lost === 0 ? null : beat / (beat + lost);
const pct = (value: number) => Math.round(100 * value);
const fmt = (n: number) => n.toLocaleString("en-US");

/** Home: all-time games won by each side, with today's tug-of-war. */
export function LiveScoreHeadline({
  initial,
  bossName,
}: {
  initial: Games;
  bossName: string;
}) {
  const games = useLiveGames(initial);
  const today = share(games.today);
  return (
    <ScoreHeadline
      label="Humans vs AI · all-time games won"
      humans={fmt(games.allTime.beat)}
      ai={fmt(games.allTime.lost)}
    >
      <TugOfWarBar
        humansLabel={
          today === null
            ? `Today vs ${bossName}: no results yet`
            : `Today vs ${bossName} ${pct(today)}%`
        }
        aiLabel={today === null ? "–" : `${100 - pct(today)}%`}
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
      humansLabel={today === null ? "Humanity –" : `Humanity ${pct(today)}%`}
      aiLabel={today === null ? "Silicon –" : `Silicon ${100 - pct(today)}%`}
      humansShare={today}
    />
  );
}
