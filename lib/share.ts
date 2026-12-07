/**
 * The spoiler-free share text (PRODUCT.md "Share"): game number, boss, score
 * against par, and one row of squares per side. Pure and client-safe.
 */
export type ShareInput = {
  gameNumber: number;
  bossName: string;
  score: number;
  par: number;
  meRounds: boolean[];
  aiRounds: boolean[];
};

const squares = (rounds: boolean[]) =>
  rounds.map((solved) => (solved ? "■" : "□")).join("");

export function shareText(input: ShareInput, url: string): string {
  return [
    `WitCheck #${input.gameNumber} · vs ${input.bossName}`,
    `Me ${input.score} – AI ${input.par}`,
    `Me ${squares(input.meRounds)}`,
    `AI ${squares(input.aiRounds)}`,
    url,
  ]
    .filter(Boolean)
    .join("\n");
}

/** "Humanity is winning today · 62%", from today's finished players. */
export function humanityStatus(beat: number, lost: number): string {
  const total = beat + lost;
  if (total === 0) return "You are humanity's first result today";
  const share = Math.round((100 * beat) / total);
  if (beat > lost) return `Humanity is winning today · ${share}%`;
  if (beat < lost) return `Humanity is losing today · ${share}%`;
  return `Humanity and the AI are level today · ${share}%`;
}
