"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import type { SubmitResponse } from "@/lib/contracts/api";
import { puzzleReportHref } from "@/lib/feedback-link";
import { bossSolved, roundPoints } from "@/lib/scoring";

import { Button } from "@/components/ui/button";

import type { ChoiceOption } from "./choice-form";
import { OptionBadge } from "./option-badge";

type RoundRevealProps = {
  /** The puzzle day, for the "report a problem" link. */
  day: string;
  result: SubmitResponse;
  choice: string;
  /** The round's options; grid options carry their picture as `preview`. */
  options: ChoiceOption[];
  bossName: string;
  /** True once "Next round" was pressed and the next round is loading. */
  leaving: boolean;
  onContinue: () => void;
  /** Offer "Report a problem" (not in the development preview). */
  canReport?: boolean;
};

const points = (n: number) => `${n} point${n === 1 ? "" : "s"}`;
/** At most this many run pips; more runs still show in the words. */
const MAX_PIPS = 10;

/** One line on how the duel went in this round, from the graded result. */
function duelLine(youRight: boolean, bot: SubmitResponse["bot"]): string {
  if (bot.graded === 0) return "No answers from the boss on this one yet.";
  const botRight = bossSolved(bot);
  if (youRight && !botRight) return "You beat it on this one.";
  if (youRight && botRight) return "It got this one too.";
  if (!youRight && botRight) return "It got this one; you didn't.";
  return "You both missed this one.";
}

/**
 * The result card under the marked options, filled only from the submit
 * response (rule 1): the verdict (a win looks and moves differently from a
 * loss: accent and a small pop, never colour alone), the points, and you
 * against the boss on this round. Focus moves to the button, which
 * describes the result for screen readers.
 */
export function RoundReveal({
  day,
  result,
  choice,
  options,
  bossName,
  leaving,
  onContinue,
  canReport = true,
}: RoundRevealProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => buttonRef.current?.focus(), []);

  /** An option as the player saw it: its key number, then its words or picture. */
  const badge = (key: string | null) => {
    const index = options.findIndex((o) => o.key === key);
    if (index < 0) return null;
    const option = options[index]!;
    return (
      <OptionBadge
        index={index}
        label={option.label}
        picture={option.preview}
      />
    );
  };
  const worth = roundPoints(result.round);
  const { bot, correct } = result;
  const last = result.roundsLeft === 0;
  // Pips and words count graded runs: the same basis as "solved".
  const pips = Math.min(bot.graded, MAX_PIPS);
  const pipsCorrect = Math.min(bot.correct, pips);

  return (
    <section
      aria-labelledby="reveal-heading"
      className="flex animate-enter flex-col gap-4 rounded-panel border border-line bg-raised p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="reveal-heading"
          className={`flex items-center gap-2 font-display text-h2 font-bold ${correct ? "text-accent" : ""}`}
        >
          <span
            aria-hidden
            className={`flex size-8 items-center justify-center rounded-full ${correct ? "animate-pop bg-accent text-btn-fg" : "border border-ink text-ink"}`}
          >
            {correct ? (
              <Check size={18} strokeWidth={3} />
            ) : (
              <X size={18} strokeWidth={3} />
            )}
          </span>
          {correct ? "You got it" : "Not this time"}
        </h2>
        <p className="text-small font-semibold">
          {correct ? `+${points(worth)}` : `0 of ${points(worth)}`}
          {worth > 1 ? " · double round" : ""}
        </p>
      </div>

      <div
        id="reveal-summary"
        className="flex animate-enter flex-col gap-2 [animation-delay:40ms]"
      >
        <div className="grid grid-cols-[auto_1fr_minmax(0,auto)] items-center gap-3 rounded-card border border-line bg-sunken p-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-eyebrow text-muted">You</span>
            <span className="flex items-center gap-1.5 font-semibold">
              {correct ? (
                <Check aria-hidden size={16} strokeWidth={3} />
              ) : (
                <X aria-hidden size={16} strokeWidth={3} />
              )}
              {correct ? "Right" : "Wrong"}
            </span>
          </div>
          <span
            aria-hidden
            className="text-center text-eyebrow font-semibold text-muted"
          >
            vs
          </span>
          <div className="flex min-w-0 flex-col items-end gap-1 text-right">
            <span className="max-w-full truncate text-eyebrow text-muted">
              {bossName}
            </span>
            <span className="font-semibold">
              {bot.graded === 0
                ? "No runs yet"
                : `${bot.correct} of ${bot.graded} runs right`}
            </span>
            {pips > 0 ? (
              <span aria-hidden className="flex gap-1">
                {Array.from({ length: pips }, (_, i) => (
                  <span
                    key={i}
                    className={`size-2.5 rounded-full ${i < pipsCorrect ? "bg-ink" : "border border-control"}`}
                  />
                ))}
              </span>
            ) : null}
          </div>
        </div>
        <p className="text-body">{duelLine(correct, bot)}</p>
        {bot.modalWrongAnswer && badge(bot.modalWrongAnswer) ? (
          <p className="text-small text-muted">
            Its usual wrong answer:{" "}
            <span className="font-semibold text-ink">
              {badge(bot.modalWrongAnswer)}
            </span>
            {bot.modalWrongAnswer === choice && !correct
              ? " (the same as yours)"
              : ""}
          </p>
        ) : null}
        {result.credit ? (
          <p className="text-small text-muted">
            Puzzle idea by {result.credit}
          </p>
        ) : null}
        {canReport ? (
          <p className="text-small">
            {/* Only after answering, so the link gives nothing away. */}
            <Link
              href={puzzleReportHref(day, result.round, "/play")}
              className="inline-flex min-h-11 items-center text-muted underline"
            >
              Report a problem with this puzzle
            </Link>
          </p>
        ) : null}
      </div>

      <Button
        ref={buttonRef}
        type="button"
        aria-describedby="reveal-heading reveal-summary"
        onClick={onContinue}
        aria-disabled={leaving}
        size="lg"
        className="animate-enter [animation-delay:80ms]"
      >
        {leaving
          ? last
            ? "Loading your results…"
            : `Loading round ${result.round + 1}…`
          : last
            ? "See results"
            : "Next round"}
      </Button>
    </section>
  );
}
