"use client";

import { useEffect, useRef, useState } from "react";

import type { ShellAsset } from "@/lib/puzzles/assets";

import {
  ROUND_REVEAL_EVENT,
  SHELL_DONE_EVENT,
  type RoundRevealDetail,
} from "./events";

export { SHELL_DONE_EVENT } from "./events";

/** Option keys in position order: A = left, B = middle, C = right. */
const POSITION_KEYS = ["A", "B", "C"];

type Phase = "ready" | "playing" | "done";

/**
 * Timings. Motion runs on the Web Animations API, which the global
 * reduced-motion CSS reset does not touch: under reduced motion the game
 * still moves (it *is* motion), but slower, in straight lines, with the two
 * swapped cups kept apart vertically instead of arcing.
 */
function timings(reduced: boolean) {
  return {
    lift: reduced ? 400 : 300,
    showCoin: reduced ? 1600 : 1200,
    lower: reduced ? 400 : 250,
    swap: reduced ? 1100 : 550,
    rest: reduced ? 300 : 150,
    turn: reduced ? 2200 : 1100,
  };
}

const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** translateX in cup widths: a cup is one third of the stage. */
const at = (slot: number, y = 0, scale = 1) =>
  `translate(${slot * 100}%, ${y}%) scale(${scale})`;

/** Runs one animation to its end and keeps its final frame. */
async function run(
  el: HTMLElement | null | undefined,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
) {
  if (!el) return;
  const animation = el.animate(keyframes, { fill: "forwards", ...options });
  await animation.finished;
  animation.commitStyles();
  animation.cancel();
}

/** Lifts a cup (up) or lowers it back over its spot. */
function liftLid(el: HTMLElement | null | undefined, up: boolean, ms: number) {
  return run(
    el,
    [
      { transform: `translateY(${up ? 0 : -38}%)` },
      { transform: `translateY(${up ? -38 : 0}%)` },
    ],
    { duration: ms, easing: up ? "ease-out" : "ease-in" },
  );
}

/**
 * The shell game. The player presses Ready, sees the coin under its cup, then
 * watches the swaps (one cup arcs over, the other passes under) and an
 * optional half turn of the tray. Answers unlock when it has finished. After
 * the server grades the round, the cups lift to show where the coin was.
 */
export function ShellGame({ asset }: { asset: ShellAsset }) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [status, setStatus] = useState("Press Ready, then watch the coin.");
  const [coinShown, setCoinShown] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const movers = useRef<(HTMLDivElement | null)[]>([]);
  const lids = useRef<(HTMLDivElement | null)[]>([]);
  // slotOf[cup] = where that cup is now (0 left, 1 middle, 2 right).
  const slotOf = useRef([0, 1, 2]);
  const turned = useRef(false);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  const lift = (cup: number, up: boolean, ms: number) =>
    liftLid(lids.current[cup], up, ms);

  async function play() {
    if (phase !== "ready") return;
    setPhase("playing");
    const t = timings(reduced.current);

    setStatus("Watch the coin.");
    setCoinShown(true);
    await lift(asset.start, true, t.lift);
    await sleep(t.showCoin);
    await lift(asset.start, false, t.lower);
    setCoinShown(false);

    setStatus("The cups are moving.");
    for (const [a, b] of asset.swaps) {
      const cupA = slotOf.current.indexOf(a);
      const cupB = slotOf.current.indexOf(b);
      const over = reduced.current
        ? [at(a), at(a, -45), at(b, -45), at(b)] // straight, kept apart
        : [at(a), at((a + b) / 2, -32, 1.04), at(b)]; // arcs over
      const under = reduced.current
        ? [at(b), at(a)]
        : [at(b), at((a + b) / 2, 10, 0.94), at(a)]; // passes under
      const front = movers.current[cupA];
      const back = movers.current[cupB];
      if (front) front.style.zIndex = "2";
      if (back) back.style.zIndex = "1";
      await Promise.all([
        run(
          front,
          over.map((transform) => ({ transform })),
          { duration: t.swap, easing: reduced.current ? "linear" : EASE },
        ),
        run(
          back,
          under.map((transform) => ({ transform })),
          { duration: t.swap, easing: reduced.current ? "linear" : EASE },
        ),
      ]);
      slotOf.current[cupA] = b;
      slotOf.current[cupB] = a;
      await sleep(t.rest);
    }

    if (asset.trayRotation === "half-turn") {
      setStatus("The tray is turned half a turn.");
      await run(
        stage.current,
        [{ transform: "rotateY(0deg)" }, { transform: "rotateY(180deg)" }],
        { duration: t.turn, easing: EASE },
      );
      turned.current = true;
    }

    setPhase("done");
    setStatus("Which cup hides the coin?");
    window.dispatchEvent(new Event(SHELL_DONE_EVENT));
  }

  // After grading: lift your (wrong) cup first, then the one with the coin.
  useEffect(() => {
    const onReveal = (event: Event) => {
      const { choice, correctAnswer } = (
        event as CustomEvent<RoundRevealDetail>
      ).detail;
      const cupAt = (key: string) => {
        const position = POSITION_KEYS.indexOf(key);
        if (position < 0) return -1;
        // After a half turn, the cup in slot s is seen at position 2 - s.
        const slot = turned.current ? 2 - position : position;
        return slotOf.current.indexOf(slot);
      };
      const t = timings(reduced.current);
      void (async () => {
        if (choice !== correctAnswer) {
          const yours = cupAt(choice);
          if (yours >= 0) {
            await liftLid(lids.current[yours], true, t.lift);
            await sleep(250);
          }
        }
        const right = cupAt(correctAnswer);
        if (right >= 0) {
          setCoinShown(true);
          await liftLid(lids.current[right], true, t.lift);
        }
        setStatus("The coin was here.");
      })();
    };
    window.addEventListener(ROUND_REVEAL_EVENT, onReveal);
    return () => window.removeEventListener(ROUND_REVEAL_EVENT, onReveal);
  }, []);

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <p role="status" aria-live="polite" className="text-sm text-muted">
        {status}
      </p>
      <div className="w-full max-w-[420px]" style={{ perspective: "900px" }}>
        <div
          ref={stage}
          aria-hidden
          className="relative aspect-[3/1.45] w-full"
        >
          {[0, 1, 2].map((cup) => (
            <div
              key={cup}
              ref={(el) => {
                movers.current[cup] = el;
              }}
              className="absolute bottom-0 left-0 flex h-full w-1/3 items-end justify-center"
              style={{ transform: at(cup) }}
            >
              {cup === asset.start ? (
                <span
                  className={`absolute bottom-[8%] left-1/2 aspect-square w-[16%] -translate-x-1/2 rounded-full bg-accent transition-opacity duration-150 ${coinShown ? "opacity-100" : "opacity-0"}`}
                />
              ) : null}
              <div
                ref={(el) => {
                  lids.current[cup] = el;
                }}
                className="relative w-[76%]"
              >
                <svg viewBox="0 0 72 80" className="h-auto w-full text-ink">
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
              </div>
            </div>
          ))}
        </div>
      </div>
      {phase === "ready" ? (
        <button
          type="button"
          onClick={() => void play()}
          className="flex h-12 items-center justify-center rounded-[14px] bg-btn px-6 text-base font-semibold text-btn-fg active:scale-[0.98]"
        >
          Ready: show me the coin
        </button>
      ) : null}
    </div>
  );
}
