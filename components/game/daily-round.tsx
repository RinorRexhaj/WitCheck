"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { ApiError, SubmitResponse } from "@/lib/contracts/api";

import { ChoiceForm, type ChoiceOption, type LockInError } from "./choice-form";
import { ROUND_REVEAL_EVENT, type RoundRevealDetail } from "./events";
import { RoundReveal } from "./round-reveal";

type DailyRoundProps = {
  day: string;
  round: number;
  bossName: string;
  options: ChoiceOption[];
  waitForAnimation: boolean;
};

/** The lock-in beat: the reveal never lands sooner than this. */
const BEAT_MS = 450;
const BEAT_REDUCED_MS = 300;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * One daily round: answer, send it to /api/submit, hold a short beat, then
 * reveal the result in place from the server's response. Nothing about the
 * answer is on the page before that response (CLAUDE.md rule 1).
 */
export function DailyRound({
  day,
  round,
  bossName,
  options,
  waitForAnimation,
}: DailyRoundProps) {
  const router = useRouter();
  const [reveal, setReveal] = useState<{
    result: SubmitResponse;
    choice: string;
  } | null>(null);
  const [leaving, setLeaving] = useState(false);

  async function lockIn(choice: string): Promise<LockInError | null> {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const beat = wait(reduced ? BEAT_REDUCED_MS : BEAT_MS);
    try {
      const response = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day, round, choice }),
      });
      const body = (await response.json()) as SubmitResponse | ApiError;
      if ("error" in body) {
        if (body.error === "already_answered") {
          // Answered in another tab: move on to the next unanswered round.
          router.refresh();
          return null;
        }
        if (body.error === "rate_limited")
          return {
            kind: "rate_limited",
            message: "Too fast. Wait a few seconds, then lock in again.",
            retryAfter: Number(response.headers.get("Retry-After")) || 5,
          };
        if (body.error === "day_closed")
          return {
            kind: "day_closed",
            message: "This day is over: a new boss is waiting.",
          };
        return {
          kind: "retry",
          message:
            body.error === "no_daily_set"
              ? "Today's puzzles are not available right now."
              : "Your answer wasn't saved.",
        };
      }
      await beat;
      setReveal({ result: body, choice });
      window.dispatchEvent(
        new CustomEvent<RoundRevealDetail>(ROUND_REVEAL_EVENT, {
          detail: { choice, correctAnswer: body.correctAnswer },
        }),
      );
      return null;
    } catch {
      return {
        kind: "retry",
        message: "You seem to be offline. Your answer wasn't sent.",
      };
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ChoiceForm
        name={`round-${round}`}
        options={options}
        waitForAnimation={waitForAnimation}
        onLockIn={lockIn}
        checkingLabel="Checking…"
        reveal={
          reveal
            ? {
                choice: reveal.choice,
                correctAnswer: reveal.result.correctAnswer,
              }
            : null
        }
      />
      {reveal ? (
        <RoundReveal
          result={reveal.result}
          choice={reveal.choice}
          options={options}
          bossName={bossName}
          leaving={leaving}
          onContinue={() => {
            if (leaving) return;
            setLeaving(true);
            if (reveal.result.roundsLeft === 0) router.push("/results");
            else router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
