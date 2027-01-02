"use client";

import { ChevronDown, Eye } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ArchiveEntry } from "@/lib/archive";
import { ROUNDS_PER_DAY, TIER_LABELS } from "@/lib/game";
import { formatDbDay } from "@/lib/time";

const FILTERS = [
  { value: "all", label: "All days", keep: () => true },
  {
    value: "decided",
    label: "Decided",
    keep: (d: ArchiveEntry) => d.humans !== null,
  },
  {
    value: "few",
    label: "Too few games",
    keep: (d: ArchiveEntry) => d.humans === null,
  },
] as const;
type Filter = (typeof FILTERS)[number]["value"];

function DayRow({ day }: { day: ArchiveEntry }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const { humans } = day;
  const humansWon = humans !== null && humans.beat > humans.lost;
  return (
    <li
      className={`overflow-hidden rounded-panel border bg-raised ${open ? "border-accent" : "border-line"}`}
    >
      <div className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
        <span
          aria-hidden
          className={`hidden min-h-8 shrink-0 items-center rounded-small border px-2.5 font-mono text-eyebrow font-semibold sm:inline-flex ${open ? "border-btn bg-btn text-btn-fg" : "border-line bg-field text-ink"}`}
        >
          #{day.gameNumber}
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-col">
            {/* A real link, so a day can be opened, shared and crawled
                without opening the row first. */}
            <Link
              href={`/days/${day.gameNumber}`}
              className="inline-flex min-h-11 items-center font-display text-lead font-bold text-ink underline-offset-4 hover:underline"
            >
              Turing Trap #{day.gameNumber} · {formatDbDay(day.day)}
            </Link>
            <span className="text-small text-muted">
              vs {day.boss.displayName} ({TIER_LABELS[day.boss.tier]}) · par{" "}
              {day.par}
            </span>
          </div>
          <Badge mono variant={humans === null ? "neutral" : "accent"}>
            {humans === null
              ? "Too few games to call"
              : humansWon
                ? `Humans won ${humans.beat}–${humans.lost}`
                : `The boss won ${humans.lost}–${humans.beat}`}
          </Badge>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`Details of day ${day.gameNumber}`}
          onClick={() => setOpen(!open)}
          className="flex size-11 shrink-0 items-center justify-center rounded-card text-muted transition-colors duration-[90ms] hover:bg-chip hover:text-ink"
        >
          <ChevronDown
            aria-hidden
            size={20}
            className={open ? "rotate-180" : ""}
          />
        </button>
      </div>
      <div
        id={panelId}
        hidden={!open}
        className="border-t border-line bg-sunken p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-2xl text-small text-muted">
            {humans === null
              ? "Too few publicly counted games to call the day."
              : `${humans.beat + humans.lost} publicly counted games: ${humans.beat} beat the boss, ${humans.lost} lost to it.`}{" "}
            See all {ROUNDS_PER_DAY} puzzles and the boss&apos;s raw answers.
          </p>
          <Button asChild size="sm">
            <Link href={`/days/${day.gameNumber}`}>
              <Eye aria-hidden size={18} />
              Inspect puzzles
              <span className="sr-only"> from day {day.gameNumber}</span>
            </Link>
          </Button>
        </div>
      </div>
    </li>
  );
}

/** Finished days, newest first, with filters. Every day is in the first HTML. */
export function DaysList({ days }: { days: ArchiveEntry[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = days.filter(FILTERS.find((f) => f.value === filter)!.keep);
  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Show" className="flex flex-wrap gap-1">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className="min-h-11 keycap rounded-card bg-surface px-3 text-small font-semibold text-ink hover:bg-chip aria-pressed:border-btn aria-pressed:bg-btn aria-pressed:text-btn-fg sm:px-4"
          >
            {f.label} ({days.filter(f.keep).length})
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="rounded-card border border-dashed border-dash p-4 text-small text-muted">
          No days here yet.
        </p>
      ) : (
        <ul aria-label="Finished days" className="flex flex-col gap-2">
          {shown.map((day) => (
            <DayRow key={day.gameNumber} day={day} />
          ))}
        </ul>
      )}
    </div>
  );
}
