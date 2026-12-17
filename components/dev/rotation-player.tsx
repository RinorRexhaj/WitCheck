"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";

import { ChoiceForm, type ChoiceOption } from "@/components/game/choice-form";
import { RoundReveal } from "@/components/game/round-reveal";
import { Button } from "@/components/ui/button";
import type { SubmitResponse } from "@/lib/contracts/api";
import {
  emptyPreview,
  readPreview,
  subscribePreview,
  updatePreview,
  type Mark,
} from "@/lib/rotation-preview";
import { beatBoss, maxScore, playerScore, roundPoints } from "@/lib/scoring";

export type PreviewRound = {
  slug: string;
  title: string;
  prompt: string;
  figure: ReactNode;
  options: ChoiceOption[];
  waitForAnimation: boolean;
  answerKey: string;
  rule: string;
  bot: SubmitResponse["bot"];
};

/**
 * Development only: plays one planned day with the real round parts. The
 * answers are in the page, so it exists in `next dev` alone.
 */
export function RotationPlayer({
  day,
  lastDay,
  par,
  rounds,
}: {
  day: number;
  lastDay: number;
  par: number;
  rounds: PreviewRound[];
}) {
  const [index, setIndex] = useState(0);
  const [choices, setChoices] = useState<string[]>([]);
  const state = useSyncExternalStore(
    subscribePreview,
    readPreview,
    emptyPreview,
  );
  const results = choices.map((choice, i) => ({
    round: i + 1,
    correct: choice === rounds[i]!.answerKey,
  }));
  const score = playerScore(results);
  const mark = (slug: string, value: Mark) =>
    updatePreview((s) => ({ ...s, marks: { ...s.marks, [slug]: value } }));

  if (index >= rounds.length)
    return (
      <section className="flex flex-col gap-5">
        <h2 className="font-display text-2xl font-bold">
          {beatBoss(score, par) ? "You beat the AI boss" : "The AI boss wins"}
        </h2>
        <p className="font-display text-display leading-none font-bold">
          <span className="text-accent">{score}</span> – {par}
          <span className="text-base font-normal text-muted">
            {" "}
            of {maxScore()}
          </span>
        </p>
        <ol className="flex flex-col gap-2 text-sm">
          {rounds.map((round, i) => (
            <li
              key={round.slug}
              className="flex flex-wrap justify-between gap-2 border-b border-faint pb-2"
            >
              <span>
                {i + 1}. {round.title}:{" "}
                {results[i]!.correct ? "right" : "wrong"}
              </span>
              <span className="text-muted">
                Haiku {round.bot.correct} of {round.bot.graded}
                {state.marks[round.slug] ? ` · ${state.marks[round.slug]}` : ""}
              </span>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-3">
          {day < lastDay ? (
            <Button asChild>
              <Link href={`/dev/rotation/${day + 1}`}>Day {day + 1}</Link>
            </Button>
          ) : null}
          <Button asChild variant="outline">
            <Link href="/dev/rotation">All days</Link>
          </Button>
        </div>
      </section>
    );

  const round = rounds[index]!;
  const choice = choices[index];
  return (
    <div key={index} className="flex flex-col gap-4">
      <p className="text-eyebrow font-semibold tracking-[0.08em] text-muted uppercase">
        Round {index + 1} / {rounds.length} · {round.title}
        {roundPoints(index + 1) > 1 ? " · double points" : ""} · {score} point
        {score === 1 ? "" : "s"}
      </p>
      <h2 className="font-display text-xl leading-snug font-bold lg:text-2xl">
        {round.prompt}
      </h2>
      {round.figure ? (
        <section
          aria-label="Puzzle"
          className="rounded-card border-[1.5px] border-line bg-surface p-4"
        >
          {round.figure}
        </section>
      ) : null}
      <ChoiceForm
        name={`preview-${day}-${index}`}
        options={round.options}
        waitForAnimation={round.waitForAnimation}
        onLockIn={async (picked) => {
          setChoices([...choices, picked]);
          return null;
        }}
        reveal={
          choice === undefined
            ? null
            : { choice, correctAnswer: round.answerKey }
        }
      />
      {choice === undefined ? null : (
        <>
          <RoundReveal
            day=""
            result={{
              round: index + 1,
              roundsLeft: rounds.length - index - 1,
              correct: choice === round.answerKey,
              correctAnswer: round.answerKey,
              bot: round.bot,
              credit: null,
            }}
            choice={choice}
            options={round.options}
            bossName="The AI boss"
            leaving={false}
            canReport={false}
            onContinue={() => {
              if (index === rounds.length - 1)
                updatePreview((s) => ({
                  ...s,
                  days: { ...s.days, [day]: { score, par } },
                }));
              setIndex(index + 1);
              window.scrollTo(0, 0);
            }}
          />
          <div className="flex flex-wrap items-center gap-3 rounded-card border border-dashed border-dash p-3 text-sm">
            <span className="font-semibold">Is this puzzle fair and fun?</span>
            {(["keep", "skip"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                variant={
                  state.marks[round.slug] === value ? "default" : "outline"
                }
                aria-pressed={state.marks[round.slug] === value}
                onClick={() => mark(round.slug, value)}
              >
                {value === "keep" ? "Keep" : "Skip"}
              </Button>
            ))}
            <span className="basis-full text-muted">
              Why: {round.rule} <code className="text-xs">{round.slug}</code>
            </span>
          </div>
        </>
      )}
    </div>
  );
}
