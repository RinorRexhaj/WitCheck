"use client";

import Link from "next/link";
import { useId, useState } from "react";

import {
  makerName,
  NAMES_ON_MAIN_SCREENS,
  TIER_LABELS,
  type ModelTier,
} from "@/lib/game";

/**
 * "Which AI is it?": opens the boss's name, maker and strength in place, with
 * a link to how it was run. The main screens only say "the AI boss"
 * (DECISIONS.md, 2026-12-16). Nothing here is secret: no par, no results.
 * Not shown while the main screens name the model themselves.
 */
export function BossDetails({
  boss,
  href = "/rules#todays-boss",
  show = !NAMES_ON_MAIN_SCREENS,
}: {
  boss: { displayName: string; provider: string; tier: ModelTier };
  /** Where the exact ID, settings and dates are. */
  href?: string;
  show?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  if (!show) return null;
  const rows = [
    ["Model", boss.displayName],
    ["Made by", makerName(boss.provider)],
    ["Strength", TIER_LABELS[boss.tier]],
  ];
  return (
    <div className="flex flex-col text-left">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 items-center justify-between gap-3 text-sm font-semibold text-ink"
      >
        <span className="underline underline-offset-4">Which AI is it?</span>
        <span aria-hidden className="w-5 text-center text-lg">
          {open ? "−" : "+"}
        </span>
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="rounded-tile bg-bg p-3 text-sm"
      >
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
          {rows.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-muted">{term}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="pt-2 text-muted">
          Its answers were recorded ahead of time, several runs per puzzle.
        </p>
        <Link
          href={href}
          className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4"
        >
          See exactly how it was run
        </Link>
      </div>
    </div>
  );
}
