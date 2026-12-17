/**
 * Plans a run of days from tested puzzles (`pnpm daily:rotation`): three
 * classic puzzles of different types, then two visual ones, the last always
 * one the boss finds hard (DECISIONS.md, 2026-12-17). Pure and seeded, so the
 * same results give the same plan.
 */
import type { RoundType } from "@/lib/game";
import { Rng } from "@/lib/puzzles/random";
import { botPar } from "@/lib/scoring";

export type RotationPuzzle = {
  slug: string;
  roundType: RoundType;
  correct: number;
  graded: number;
};
export type RotationDay = { day: number; par: number; rounds: string[] };
export type Rotation = { model: string; days: RotationDay[] };

/** The par a day should have at most: five of six points then win it. */
const TARGET_PAR = 4;

/** Kinds that use the same trick, so they don't share a day. */
const TRICKS: Record<string, readonly string[]> = {
  mirror: [
    "apple",
    "stamp",
    "turn-over",
    "socket",
    "reflection",
    "mirror-clock",
    "mirror-die",
    "mirror-view",
    "lake",
    "flipped",
  ],
  compare: ["biscuits", "turned-tray", "twinless"],
  winding: ["vines", "whirls"],
  road: ["way-back", "roadside", "no-left", "fork", "walker-map"],
};

/** `visual-apple-0005` → `apple`. */
export const visualKind = (slug: string) =>
  slug.replace(/^visual-/, "").replace(/-\d+$/, "");
export const visualTrick = (slug: string) => {
  const kind = visualKind(slug);
  return (
    Object.keys(TRICKS).find((name) => TRICKS[name]!.includes(kind)) ?? kind
  );
};

const rate = (p: RotationPuzzle) => p.correct / p.graded;
export const isHard = (p: { correct: number; graded: number }) =>
  p.graded > 0 && p.correct * 2 <= p.graded;

const parOf = (rounds: readonly RotationPuzzle[]) =>
  botPar(
    rounds.map((p, i) => ({
      round: i + 1,
      runs: p.graded,
      correct: p.correct,
    })),
  ).par;

type Slot = {
  classics: RotationPuzzle[];
  fourth: RotationPuzzle;
  fifth: RotationPuzzle;
};
const roundsOf = (d: Slot) => [...d.classics, d.fourth, d.fifth];
const copyOf = (days: readonly Slot[]) =>
  days.map((d) => ({ ...d, classics: [...d.classics] }));

/** How far a plan is from a good one; 0 is perfect. */
function cost(days: readonly Slot[]): number {
  let total = 0;
  const used = new Map<string, number>();
  days.forEach((d, i) => {
    total += 60 * Math.max(0, parOf(roundsOf(d)) - TARGET_PAR);
    const kinds = [visualKind(d.fourth.slug), visualKind(d.fifth.slug)];
    if (kinds[0] === kinds[1]) total += 500;
    else if (visualTrick(d.fourth.slug) === visualTrick(d.fifth.slug))
      total += 50;
    for (const kind of kinds) used.set(kind, (used.get(kind) ?? 0) + 1);
    const next = days[i + 1];
    if (next)
      for (const p of [next.fourth, next.fifth])
        if (kinds.includes(visualKind(p.slug))) total += 8;
  });
  // Spread round 4 over many kinds.
  for (const n of used.values()) if (n > 2) total += 2 * (n - 2);
  return total;
}

const STEPS = 60_000;

export function planRotation(
  puzzles: readonly RotationPuzzle[],
  count: number,
  seed = 1,
): RotationDay[] {
  const rng = new Rng(seed);
  const tried = puzzles.filter((p) => p.graded >= 3);
  const visual = tried.filter((p) => p.roundType === "visual");
  const hard = rng.shuffle(visual.filter(isHard));
  if (hard.length < count)
    throw new Error(
      `${count} days need ${count} hard visual puzzles; there are ${hard.length}.`,
    );

  // Three classic types a day: always those with the most puzzles left.
  const left = new Map<RoundType, RotationPuzzle[]>();
  for (const p of rng.shuffle(tried))
    if (p.roundType !== "visual")
      left.set(p.roundType, [...(left.get(p.roundType) ?? []), p]);
  const classics = Array.from({ length: count }, (_, day) => {
    const types = [...left.keys()]
      .filter((t) => left.get(t)!.length > 0)
      .sort((a, b) => left.get(b)!.length - left.get(a)!.length)
      .slice(0, 3);
    if (types.length < 3)
      throw new Error(`Not enough classic puzzles for day ${day + 1}.`);
    return rng.shuffle(types).map((t) => left.get(t)!.pop()!);
  });

  // Puzzles the boss sometimes misses first: they keep the par down.
  const spare = [
    ...hard.slice(count),
    ...rng.shuffle(visual.filter((p) => !isHard(p))),
  ].sort((a, b) => rate(a) - rate(b));
  if (spare.length < count)
    throw new Error(`Not enough visual puzzles for ${count} days.`);
  const days: Slot[] = classics.map((c, i) => ({
    classics: c,
    fourth: spare[i]!,
    fifth: hard[i]!,
  }));
  const pool = spare.slice(count);

  /** One random exchange that keeps the plan valid, or null. */
  const exchange = (): (() => void) | null => {
    const a = days[rng.int(0, count - 1)]!;
    const b = days[rng.int(0, count - 1)]!;
    switch (rng.int(0, 4)) {
      case 0:
        return () => ([a.fifth, b.fifth] = [b.fifth, a.fifth]);
      case 1:
        return () => ([a.fourth, b.fourth] = [b.fourth, a.fourth]);
      case 2: {
        if (pool.length === 0) return null;
        const i = rng.int(0, pool.length - 1);
        return () => ([a.fourth, pool[i]] = [pool[i]!, a.fourth]);
      }
      case 3:
        return isHard(a.fourth)
          ? () => ([a.fourth, b.fifth] = [b.fifth, a.fourth])
          : null;
      default: {
        const x = rng.int(0, 2);
        const type = a.classics[x]!.roundType;
        const y = b.classics.findIndex((p) => p.roundType === type);
        return y < 0
          ? null
          : () =>
              ([a.classics[x], b.classics[y]] = [
                b.classics[y]!,
                a.classics[x]!,
              ]);
      }
    }
  };

  // Simulated annealing: exchange puzzles between days, keeping what helps.
  let now = cost(days);
  let best = { cost: now, days: copyOf(days) };
  for (let i = 0; i < STEPS && best.cost > 0; i += 1) {
    const swap = exchange();
    if (!swap) continue;
    swap();
    const after = cost(days);
    const heat = 12 * (1 - i / STEPS) ** 2 + 0.01;
    if (after > now && rng.next() >= Math.exp((now - after) / heat)) {
      swap(); // the same exchange again undoes it
      continue;
    }
    now = after;
    if (now < best.cost) best = { cost: now, days: copyOf(days) };
  }
  return best.days.map((d, i) => ({
    day: i + 1,
    par: parOf(roundsOf(d)),
    rounds: roundsOf(d).map((p) => p.slug),
  }));
}
