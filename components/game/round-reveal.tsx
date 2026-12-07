"use client";

import { Check, X } from "lucide-react";
import { useEffect, useRef } from "react";

import type { SubmitResponse } from "@/lib/contracts/api";
import { roundPoints } from "@/lib/scoring";

type RoundRevealProps = {
  result: SubmitResponse;
  choice: string;
  options: { key: string; label: string }[];
  bossName: string;
  onContinue: () => void;
};

const points = (n: number) => `${n} point${n === 1 ? "" : "s"}`;

/**
 * Shown after the server has graded a round: right or wrong (icon and words,
 * never colour alone), the correct answer, and how the boss did on it.
 */
export function RoundReveal({
  result,
  choice,
  options,
  bossName,
  onContinue,
}: RoundRevealProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => buttonRef.current?.focus(), []);

  const label = (key: string | null) => {
    if (key === null) return null;
    const option = options.find((o) => o.key === key);
    return option ? `${key} · ${option.label}` : key;
  };
  const worth = roundPoints(result.round);
  const { bot } = result;
  const last = result.roundsLeft === 0;

  return (
    <section
      aria-labelledby="reveal-heading"
      className="flex flex-col gap-4 rounded-2xl border-[1.5px] border-line bg-surface p-4 lg:p-5"
    >
      <h2
        id="reveal-heading"
        className="flex items-center gap-2 font-display text-2xl font-bold"
      >
        <span
          aria-hidden
          className={`flex size-8 items-center justify-center rounded-full ${result.correct ? "bg-ink text-bg" : "border-[1.5px] border-ink text-ink"}`}
        >
          {result.correct ? <Check size={18} /> : <X size={18} />}
        </span>
        {result.correct ? "You got it" : "Not this time"}
      </h2>
      <dl
        id="reveal-summary"
        className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]"
      >
        <dt className="text-muted">Your answer</dt>
        <dd>{label(choice)}</dd>
        {result.correct ? null : (
          <>
            <dt className="text-muted">Correct answer</dt>
            <dd className="font-semibold">{label(result.correctAnswer)}</dd>
          </>
        )}
        <dt className="text-muted">Points</dt>
        <dd>
          {result.correct ? `+${points(worth)}` : `0 of ${points(worth)}`}
          {worth > 1 ? " (double round)" : ""}
        </dd>
        <dt className="text-muted">{bossName}</dt>
        <dd>
          {bot.runs === 0
            ? "No bot runs yet"
            : `Solved it in ${bot.correct} of ${bot.runs} runs`}
        </dd>
        {bot.modalWrongAnswer ? (
          <>
            <dt className="text-muted">Its usual wrong answer</dt>
            <dd>{label(bot.modalWrongAnswer)}</dd>
          </>
        ) : null}
      </dl>
      <button
        ref={buttonRef}
        type="button"
        aria-describedby="reveal-heading reveal-summary"
        onClick={onContinue}
        className="flex h-14 items-center justify-center rounded-[14px] bg-btn text-base font-semibold text-btn-fg"
      >
        {last ? "See results" : "Next round"}
      </button>
    </section>
  );
}
