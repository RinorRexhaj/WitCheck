"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { ApiError, SubmitResponse } from "@/lib/contracts/api";

import { ChoiceForm, type ChoiceOption } from "./choice-form";
import { RoundReveal } from "./round-reveal";

type DailyRoundProps = {
  day: string;
  round: number;
  bossName: string;
  options: ChoiceOption[];
  waitForAnimation: boolean;
};

const MESSAGES: Partial<Record<ApiError["error"], string>> = {
  rate_limited: "Too fast. Wait a moment and try again.",
  day_closed: "This day is over. Reload the page for today's boss.",
  no_daily_set: "Today's puzzles are not available. Try again later.",
};

/**
 * One daily round: answer, send it to /api/submit, then reveal the result
 * from the server's response. Nothing about the answer is on the page
 * before that response (CLAUDE.md rule 1).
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

  async function lockIn(choice: string): Promise<string | null> {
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
        return MESSAGES[body.error] ?? "Could not save your answer. Try again.";
      }
      setReveal({ result: body, choice });
      return null;
    } catch {
      return "Could not save your answer. Check your connection and try again.";
    }
  }

  if (reveal) {
    return (
      <RoundReveal
        result={reveal.result}
        choice={reveal.choice}
        options={options}
        bossName={bossName}
        onContinue={() =>
          reveal.result.roundsLeft === 0
            ? router.push("/results")
            : router.refresh()
        }
      />
    );
  }

  return (
    <ChoiceForm
      name={`round-${round}`}
      options={options}
      waitForAnimation={waitForAnimation}
      onLockIn={lockIn}
    />
  );
}
