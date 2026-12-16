/**
 * Turing Trap scoring (DECISIONS.md, 2026-12-07). Pure and client-safe.
 *
 * - Rounds 1–4 are worth 1 point, round 5 is worth 2 (max 6).
 * - The boss's par is its expected score: the sum over rounds of
 *   pass rate × round points, rounded half-down (2.5 → 2).
 * - The player beats the boss when their score is greater than par.
 */
import { ROUNDS_PER_DAY } from "@/lib/game";
import { addDays, type PuzzleDay } from "@/lib/time";

export const DOUBLE_ROUND = ROUNDS_PER_DAY;

export function roundPoints(round: number): number {
  if (!Number.isInteger(round) || round < 1 || round > ROUNDS_PER_DAY)
    throw new RangeError(`No round ${round}`);
  return round === DOUBLE_ROUND ? 2 : 1;
}

export function maxScore(): number {
  let total = 0;
  for (let round = 1; round <= ROUNDS_PER_DAY; round++)
    total += roundPoints(round);
  return total;
}

export function playerScore(
  results: { round: number; correct: boolean }[],
): number {
  return results.reduce(
    (sum, r) => sum + (r.correct ? roundPoints(r.round) : 0),
    0,
  );
}

export type BotRound = {
  round: number;
  runs: number;
  correct: number;
  /** Unparseable replies and refusals are not graded (never counted wrong). */
  unparseable?: number;
  refused?: number;
};

/**
 * Whether any score beats this par. A par of the maximum can't be beaten: a
 * tie goes to the boss. The scheduling scripts warn about such days.
 */
export function isWinnable(par: number): boolean {
  return beatBoss(maxScore(), par);
}

/**
 * The boss's par. Pass rate is correct / graded runs. A round with no graded
 * runs counts 0 and marks the par `incomplete`, as does a missing round.
 */
export function botPar(rounds: BotRound[]): {
  par: number;
  expected: number;
  incomplete: boolean;
} {
  let expected = 0;
  let incomplete = false;
  for (let round = 1; round <= ROUNDS_PER_DAY; round++) {
    const r = rounds.find((x) => x.round === round);
    const graded = r ? r.runs - (r.unparseable ?? 0) - (r.refused ?? 0) : 0;
    if (!r || graded <= 0) {
      incomplete = true;
      continue;
    }
    expected += (roundPoints(round) * r.correct) / graded;
  }
  // Half-down; the epsilon keeps 2.5 computed as 2.5000000000000004 at 2.
  const par = Math.max(0, Math.ceil(expected - 0.5 - 1e-9));
  return { par, expected, incomplete };
}

export function beatBoss(score: number, par: number): boolean {
  return score > par;
}

/** Consecutive UTC days played, ending today or (if not played yet) yesterday. */
export function streak(days: readonly string[], today: PuzzleDay): number {
  const played = new Set(days);
  let day = played.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (played.has(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

/**
 * Whether the boss "solved" a round: right in most of its graded runs
 * (unparseable replies and refusals don't count either way). One rule for
 * the reveal, results and share squares, so they always agree.
 */
export function bossSolved(bot: { correct: number; graded: number }): boolean {
  return bot.graded > 0 && bot.correct * 2 > bot.graded;
}
