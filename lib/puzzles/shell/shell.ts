/**
 * Shell game (PUZZLES.md, round 3): three identical cups, a coin under one,
 * 6–10 swaps, and optionally a half turn of the whole tray at the end, which
 * mirrors the row. Players watch an animation; models get the same sequence
 * as one image of numbered frames (`renderShellFrames`).
 */
import type { ShellAsset } from "../assets";
import { parseCandidate } from "../candidate";
import { candidateId, type Generator } from "../generator";
import { fixedOptions } from "../options";
import { Rng } from "../random";
import { label, n, svgDocument } from "../svg";

export const POSITION_LABELS = ["Left", "Middle", "Right"] as const;

/** Independent solver: follow the coin through each swap. */
export function solveShell(asset: ShellAsset): number {
  let coin = asset.start;
  for (const [a, b] of asset.swaps) {
    if (coin === a) coin = b;
    else if (coin === b) coin = a;
  }
  return asset.trayRotation === "half-turn" ? 2 - coin : coin;
}

/** By construction: track which cup is where, then find the coin's cup. */
function finalPositionByPermutation(asset: ShellAsset): number {
  // slots[p] = the cup (by starting position) now at position p
  const slots = [0, 1, 2];
  for (const [a, b] of asset.swaps) {
    [slots[a], slots[b]] = [slots[b]!, slots[a]!];
  }
  if (asset.trayRotation === "half-turn") slots.reverse();
  return slots.indexOf(asset.start);
}

const FRAME_W = 210;
const FRAME_H = 130;
const CUP_X = [45, 105, 165];

function cup(x: number, y: number): string {
  return `<path d="M${x - 18},${y - 26} h36 l8,40 h-52 z" stroke-width="2"/>`;
}

function frame(index: number, title: string, content: string): string {
  const col = index % 3;
  const row = Math.floor(index / 3);
  const x = col * (FRAME_W + 12);
  const y = row * (FRAME_H + 12);
  return (
    `<g transform="translate(${x} ${y})">` +
    `<rect x="0.5" y="0.5" width="${FRAME_W - 1}" height="${FRAME_H - 1}" rx="10" stroke-width="1.5"/>` +
    `<text x="12" y="22" font-size="14" font-weight="700" fill="currentColor" stroke="none">${title}</text>` +
    content +
    `</g>`
  );
}

function cupsRow(): string {
  return CUP_X.map((x) => cup(x, 92)).join("");
}

function swapArrow(a: number, b: number): string {
  const [left, right] = a < b ? [a, b] : [b, a];
  const x1 = CUP_X[left]!;
  const x2 = CUP_X[right]!;
  const lift = 18 + (right - left) * 10;
  const mid = (x1 + x2) / 2;
  const head = (x: number, dir: number) =>
    `<polyline points="${n(x - 6 * dir)},${n(58)} ${x},${n(64)} ${n(x + 6 * dir)},${n(58)}" stroke-width="2"/>`;
  return (
    `<path d="M${x1},64 Q${n(mid)},${n(64 - lift * 2)} ${x2},64" stroke-width="2"/>` +
    head(x1, 1) +
    head(x2, -1)
  );
}

/** All frames as one contact sheet: start, each swap, and the half turn if any. */
export function renderShellFrames(asset: ShellAsset): string {
  const frames: string[] = [];
  frames.push(
    frame(
      0,
      "Start",
      cupsRow() +
        `<circle cx="${CUP_X[asset.start]}" cy="${118}" r="7" fill="currentColor"/>` +
        label(CUP_X[asset.start]!, 34, "coin under this cup", 10, 500),
    ),
  );
  asset.swaps.forEach(([a, b], index) => {
    frames.push(
      frame(frames.length, `Swap ${index + 1}`, cupsRow() + swapArrow(a, b)),
    );
  });
  if (asset.trayRotation === "half-turn") {
    frames.push(
      frame(
        frames.length,
        "Tray turned half a turn",
        cupsRow() + label(105, 118, "left and right trade places", 10, 500),
      ),
    );
  }
  const rows = Math.ceil(frames.length / 3);
  const width = 3 * FRAME_W + 2 * 12;
  const height = rows * FRAME_H + (rows - 1) * 12;
  const alt = shellAlt(asset);
  return svgDocument(width, height, alt, frames.join(""));
}

export function shellAlt(asset: ShellAsset): string {
  const name = (p: number) => POSITION_LABELS[p]!.toLowerCase();
  const swaps = asset.swaps
    .map(([a, b], i) => `swap ${i + 1}: ${name(a)} and ${name(b)}`)
    .join("; ");
  const turn =
    asset.trayRotation === "half-turn"
      ? " Then the whole tray is turned half a turn."
      : "";
  return `Three identical cups in a row. At the start the coin is under the ${name(asset.start)} cup. The cups in two positions trade places in each step: ${swaps}.${turn}`;
}

export const shellSwaps: Generator = {
  name: "swaps",
  version: 1,
  roundType: "shell_game",
  generate(seed) {
    const rng = new Rng(seed * 9173 + 23);
    const swapCount = rng.int(6, 10);
    const pairs: [number, number][] = [
      [0, 1],
      [1, 2],
      [0, 2],
    ];
    const swaps: [number, number][] = [];
    let previous: [number, number] | undefined;
    for (let i = 0; i < swapCount; i += 1) {
      let pair = rng.pick(pairs);
      // Avoid immediately undoing the previous swap, which looks like nothing happened.
      while (pair === previous) pair = rng.pick(pairs);
      previous = pair;
      swaps.push(rng.next() < 0.5 ? [pair[0], pair[1]] : [pair[1], pair[0]]);
    }
    const asset: ShellAsset = {
      kind: "shell",
      cups: 3,
      start: rng.int(0, 2),
      swaps,
      trayRotation: rng.next() < 0.35 ? "half-turn" : "none",
    };
    const final = finalPositionByPermutation(asset);
    const { options, answerKey } = fixedOptions([...POSITION_LABELS], final);
    const turn =
      asset.trayRotation === "half-turn"
        ? ", then the whole tray is turned half a turn"
        : "";
    return parseCandidate({
      id: candidateId("shell_game", "swaps", seed),
      roundType: "shell_game",
      prompt: `Watch the coin. The cups are swapped ${swapCount} times${turn}. Which cup hides the coin at the end?`,
      options,
      answerKey,
      answerRule: `Follow the coin: it starts ${POSITION_LABELS[asset.start]!.toLowerCase()}; each swap moves it only when its cup is one of the two swapped${asset.trayRotation === "half-turn" ? "; the half turn mirrors left and right" : ""}. It ends ${POSITION_LABELS[final]!.toLowerCase()}.`,
      assets: asset,
      generator: { name: "swaps", version: 1, seed, params: {} },
      sourceNote:
        "Generated (WitCheck shell-game generator). Inspired by BIG-bench tracking shuffled objects.",
      review: "pending",
    });
  },
};
