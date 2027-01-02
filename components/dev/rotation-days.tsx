"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  choicesText,
  emptyPreview,
  readPreview,
  subscribePreview,
} from "@/lib/rotation-preview";

/** Development only: the planned days, with how you did on each. */
export function RotationDays({
  days,
}: {
  days: { day: number; kinds: string[] }[];
}) {
  const state = useSyncExternalStore(
    subscribePreview,
    readPreview,
    emptyPreview,
  );
  const [copied, setCopied] = useState(false);
  const marks = Object.values(state.marks);
  const played = Object.values(state.days);
  const won = played.filter((d) => d.score > d.par).length;

  async function copy() {
    await navigator.clipboard.writeText(choicesText(state));
    setCopied(true);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-small text-muted">
          {played.length} of {days.length} days played, {won} won.{" "}
          {marks.filter((m) => m === "keep").length} puzzles kept,{" "}
          {marks.filter((m) => m === "skip").length} skipped.
        </p>
        <Button type="button" variant="outline" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy my choices"}
        </Button>
      </div>
      <ol className="grid gap-2 sm:grid-cols-2">
        {days.map(({ day, kinds }) => {
          const result = state.days[day];
          return (
            <li key={day}>
              <Link
                href={`/dev/rotation/${day}`}
                className="flex min-h-16 flex-col justify-center gap-0.5 rounded-card border border-line bg-surface px-4 py-3"
              >
                <span className="flex justify-between gap-2 font-semibold">
                  Day {day}
                  <span>
                    {result
                      ? `You ${result.score} – ${result.par} · ${result.score > result.par ? "won" : "lost"}`
                      : "Play"}
                  </span>
                </span>
                <span className="text-eyebrow text-muted">
                  {kinds.join(" · ")}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
