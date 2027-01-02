import { Check, Minus, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { WeeklyRank } from "@/lib/roster";
import { formatDbDay, type PuzzleDay } from "@/lib/time";

/**
 * Monday to Sunday (UTC): a filled tick for a slain boss, an outlined cross
 * for a loss, a dashed ring for a day not finished (with a dash once it has
 * passed). Shape and words, never colour alone.
 */
function WeekDots({
  days,
  today,
}: {
  days: WeeklyRank["days"];
  today: PuzzleDay;
}) {
  return (
    <ol aria-label="This week" className="grid grid-cols-7 gap-1">
      {days.map(({ day, slain }) => {
        const name = formatDbDay(day).split(" ")[0]!;
        const isToday = day === today;
        return (
          <li key={day} className="flex flex-col items-center gap-1.5">
            <span
              aria-hidden
              className={`flex size-8 items-center justify-center rounded-full ${
                slain === true
                  ? "bg-accent text-btn-fg"
                  : slain === false
                    ? "border border-ink text-ink"
                    : "border border-dashed border-dash text-muted"
              } ${isToday ? "ring-2 ring-chip ring-offset-2 ring-offset-surface" : ""}`}
            >
              {slain === true ? (
                <Check size={16} strokeWidth={3} />
              ) : slain === false ? (
                <X size={16} strokeWidth={3} />
              ) : day < today ? (
                <Minus size={14} />
              ) : null}
            </span>
            <span
              className={`font-mono text-eyebrow font-semibold ${isToday ? "text-ink" : "text-muted"}`}
            >
              <span aria-hidden>{name.slice(0, 2)}</span>
              <span className="sr-only">
                {name}
                {isToday ? " (today)" : ""}:{" "}
                {slain === true
                  ? "boss slain"
                  : slain === false
                    ? "the boss won"
                    : day > today
                      ? "still to come"
                      : "not finished"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** What today means for the streak; null without one to keep. */
function streakLine(streak: number, finishedToday: boolean): string | null {
  if (streak < 1) return null;
  return finishedToday
    ? `Come back after 00:00 UTC to keep your ${streak}‑day streak going.`
    : `Finish today's rounds to keep your ${streak}‑day streak.`;
}

/**
 * Your week: bosses slain, how that compares, and each day. Only your own
 * rank, never a list of other players (DECISIONS.md, 2026-12-07).
 */
export function WeekCard({
  week,
  today,
  headingId,
  streak = 0,
  note,
  className,
}: {
  week: WeeklyRank;
  today: PuzzleDay;
  /** Unique per copy: the roster has one in a tab and one beside it. */
  headingId: string;
  /** Your current streak, for the line under the days. */
  streak?: number;
  /** Shown instead of the streak line. */
  note?: string;
  className?: string;
}) {
  const finishedToday = week.days.some(
    (d) => d.day === today && d.slain !== null,
  );
  const line = note ?? streakLine(streak, finishedToday);
  return (
    <Card aria-labelledby={headingId} className={className}>
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="eyebrow">Your week · {formatDbDay(week.weekStart)}</p>
          {week.slain !== null && week.betterThan !== null ? (
            <Badge>
              Better than {week.betterThan}% of {week.players} players
            </Badge>
          ) : null}
        </div>
        <h2 id={headingId} className="font-display text-lead font-bold">
          {week.slain === null
            ? "No finished days yet"
            : `${week.slain} boss${week.slain === 1 ? "" : "es"} slain`}
        </h2>
        {week.slain === null ? (
          <p className="text-small text-muted">
            Finish a day this week to get a rank.
          </p>
        ) : week.betterThan === null ? (
          <p className="text-small text-muted">
            Not enough players this week yet for a ranking.
          </p>
        ) : null}
      </div>
      <WeekDots days={week.days} today={today} />
      {line ? <p className="text-small text-muted">{line}</p> : null}
    </Card>
  );
}
