"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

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
  // Pending while the next round (or the results) loads; it ends on its own
  // if that navigation fails, so the button never sticks (review L7).
  const [leaving, startLeaving] = useTransition();

  async function lockIn(choice: string): Promise<LockInError | null> {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const beat = wait(reduced ? BEAT_REDUCED_MS : BEAT_MS);
    let response: Response;
    try {
      response = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day, round, choice }),
      });
    } catch {
      return {
        kind: "retry",
        message: "You seem to be offline. Your answer wasn't sent.",
      };
    }
    // A server error page isn't JSON, and the answer may already be saved:
    // say so rather than blaming the connection (review L2).
    const body = response.headers
      .get("content-type")
      ?.includes("application/json")
      ? ((await response.json().catch(() => null)) as
          SubmitResponse | ApiError | null)
      : null;
    if (!body)
      return {
        kind: "retry",
        message:
          "Something went wrong on our side. Lock in again: if your answer was already saved, you'll move on to the next round.",
      };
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
          message: "This day is over: new rounds are waiting.",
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
          day={day}
          result={reveal.result}
          choice={reveal.choice}
          options={options}
          bossName={bossName}
          leaving={leaving}
          onContinue={() => {
            if (leaving) return;
            startLeaving(() => {
              if (reveal.result.roundsLeft === 0) router.push("/results");
              else router.refresh();
            });
          }}
        />
      ) : null}
    </div>
  );
}
