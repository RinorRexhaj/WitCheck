/**
 * The spoiler-free share text (PRODUCT.md "Share"): game number, boss, score
 * against par, and one row of squares per side. Pure and client-safe.
 */
import { MIN_PUBLIC_COUNT } from "@/lib/game";

export type ShareInput = {
  gameNumber: number;
  bossName: string;
  score: number;
  par: number;
  meRounds: boolean[];
  aiRounds: boolean[];
};

/**
 * A shared result's link-preview image. Outside `/api/`, which robots.txt
 * closes: X and LinkedIn show no image they aren't allowed to fetch.
 */
export function shareImagePath(id: string): string {
  return `/s/${encodeURIComponent(id)}/card.png`;
}

const squares = (rounds: boolean[]) =>
  rounds.map((solved) => (solved ? "■" : "□")).join("");

export function shareText(input: ShareInput, url: string): string {
  return [
    `WitCheck #${input.gameNumber} · vs ${input.bossName}`,
    `Me ${input.score} – AI ${input.par} · ${input.score > input.par ? "Beat the boss" : "The boss won"}`,
    `Me ${squares(input.meRounds)}`,
    `AI ${squares(input.aiRounds)}`,
    url,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * "Humanity is winning today · 62%", from a day's finished games. `when` is
 * "today" or e.g. "on Mon 7 Dec". Below MIN_PUBLIC_COUNT games there is no
 * percentage: one or two results are not a trend.
 */
export function humanityStatus(
  beat: number,
  lost: number,
  when = "today",
): string {
  const total = beat + lost;
  if (total < MIN_PUBLIC_COUNT) return `Early days: few results ${when} yet`;
  const share = Math.round((100 * beat) / total);
  if (beat > lost) return `Humanity is winning ${when} · ${share}%`;
  if (beat < lost) return `Humanity is losing ${when} · ${share}%`;
  return `Humanity and the AI are level ${when} · ${share}%`;
}
