import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { GridImage, PuzzleFigure } from "@/components/game/puzzle-figure";
import { PilotRound } from "@/components/pilot/pilot-round";
import { getDb } from "@/lib/db";
import { ROUND_LABELS } from "@/lib/game";
import { pilotState } from "@/lib/pilot";
import { gridDocument } from "@/lib/puzzles/grid/grid";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function PilotSession({
  params,
}: {
  params: PageProps<"/pilot/[session]">["params"];
}) {
  await connection();
  const { session } = await params;
  const state = UUID.test(session)
    ? await pilotState(getDb(), session)
    : { status: "not_found" as const };

  if (state.status === "not_found") {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-2xl font-bold">Playtest not found</h1>
        <Link href="/pilot" className="font-semibold">
          Start a new playtest
        </Link>
      </div>
    );
  }

  if (state.status === "finished") {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-[28px] font-bold">Thank you!</h1>
        <p className="text-lg">
          You got <strong>{state.correct}</strong> of {state.total} right.
        </p>
        <p className="text-muted">
          Your answers help us choose which puzzles to keep. You can close this
          page.
        </p>
      </div>
    );
  }

  const { puzzle, position, total } = state;
  const options = puzzle.options.map((option, index) => ({
    ...option,
    label:
      puzzle.assets.kind === "grids" ? `Option ${index + 1}` : option.label,
    preview:
      puzzle.assets.kind === "grids" &&
      puzzle.assets.optionGrids[option.key] ? (
        <GridImage
          fit
          svg={gridDocument(
            puzzle.assets.optionGrids[option.key]!,
            `Option ${index + 1}`,
          )}
        />
      ) : undefined,
  }));

  return (
    <div key={puzzle.id} className="flex flex-col gap-5">
      <div className="flex items-center justify-between text-sm text-muted">
        <span>
          Puzzle {position} of {total}
        </span>
        <span>{ROUND_LABELS[puzzle.roundType]}</span>
      </div>
      <div
        role="progressbar"
        aria-label="Playtest progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={position - 1}
        className="h-1.5 overflow-hidden rounded-full bg-faint"
      >
        <div
          className="h-full bg-ink"
          style={{ width: `${((position - 1) / total) * 100}%` }}
        />
      </div>
      <h1 className="font-display text-xl leading-snug font-bold lg:text-2xl">
        {puzzle.prompt}
      </h1>
      {puzzle.assets.kind !== "none" ? (
        <section
          aria-label="Puzzle"
          className="rounded-card border-[1.5px] border-line bg-surface p-4"
        >
          <PuzzleFigure assets={puzzle.assets} />
        </section>
      ) : null}
      <PilotRound
        sessionId={session}
        puzzleId={puzzle.id}
        options={options}
        waitForAnimation={puzzle.assets.kind === "shell"}
      />
    </div>
  );
}

export default function PilotSessionPage({
  params,
}: PageProps<"/pilot/[session]">) {
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-2xl flex-col px-5 pt-6 pb-12"
    >
      <Suspense fallback={<p role="status">Loading…</p>}>
        <PilotSession params={params} />
      </Suspense>
    </main>
  );
}
