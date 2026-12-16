import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

import { GridImage, PuzzleFigure } from "@/components/game/puzzle-figure";
import { PilotRound } from "@/components/pilot/pilot-round";
import { SiteHeader } from "@/components/site/site-header";
import { getDb } from "@/lib/db";
import { ROUND_LABELS } from "@/lib/game";
import { pilotState } from "@/lib/pilot";
import { gridDocument } from "@/lib/puzzles/grid/grid";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The site header stays off while a puzzle is being answered, as in /play. */
function Page({
  header = false,
  children,
}: {
  header?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      {header ? <SiteHeader /> : null}
      <main
        id="main"
        className="mx-auto flex w-full max-w-2xl flex-col px-5 pt-6 pb-12"
      >
        {children}
      </main>
    </>
  );
}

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
      <Page header>
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-h2 font-bold lg:text-4xl">
            Playtest not found
          </h1>
          <Link
            href="/pilot"
            className="inline-flex min-h-11 items-center font-semibold"
          >
            Start a new playtest
          </Link>
        </div>
      </Page>
    );
  }

  if (state.status === "finished") {
    return (
      <Page header>
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-h2 font-bold lg:text-4xl">
            Thank you!
          </h1>
          <p className="text-lg">
            You got <strong>{state.correct}</strong> of {state.total} right.
          </p>
          <p className="text-muted">
            Your answers help us choose which puzzles to keep. You can close
            this page.
          </p>
        </div>
      </Page>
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
    <Page>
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
    </Page>
  );
}

export default function PilotSessionPage({
  params,
}: PageProps<"/pilot/[session]">) {
  return (
    <Suspense
      fallback={
        <Page>
          <p role="status">Loading…</p>
        </Page>
      }
    >
      <PilotSession params={params} />
    </Suspense>
  );
}
