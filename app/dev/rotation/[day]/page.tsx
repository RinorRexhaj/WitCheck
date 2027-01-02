import { and, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { modelResults, puzzles } from "@/db/schema";
import {
  RotationPlayer,
  type PreviewRound,
} from "@/components/dev/rotation-player";
import { GridImage, PuzzleFigure } from "@/components/game/puzzle-figure";
import { getDb } from "@/lib/db";
import { ROUND_LABELS } from "@/lib/game";
import { parseAssets } from "@/lib/puzzles/assets";
import { gridDocument } from "@/lib/puzzles/grid/grid";
import type { Rotation } from "@/lib/rotation";
import { botPar } from "@/lib/scoring";
import rotationFile from "@/puzzles/rotation.json";

// Dev-only: one planned day with its answers (CLAUDE.md rule 1), so it 404s in
// every non-development build. Nothing is recorded.
export const metadata: Metadata = {
  title: "Planned day (dev)",
  robots: { index: false, follow: false },
};

const rotation: Rotation = rotationFile;
type DayProps = PageProps<"/dev/rotation/[day]">;

async function Day({ params }: Pick<DayProps, "params">) {
  await connection();
  const { day } = await params;
  const planned = rotation.days.find((d) => String(d.day) === day);
  if (!planned) notFound();
  const rows = await getDb()
    .select({ puzzle: puzzles, result: modelResults })
    .from(puzzles)
    .leftJoin(
      modelResults,
      and(
        eq(modelResults.puzzleId, puzzles.id),
        eq(modelResults.modelId, rotation.model),
      ),
    )
    .where(inArray(puzzles.slug, planned.rounds));
  const missing = planned.rounds.filter(
    (slug) => !rows.some((r) => r.puzzle.slug === slug && r.result),
  );
  if (missing.length > 0)
    return (
      <p className="text-body">
        Not in this database yet: {missing.join(", ")}. Run{" "}
        <code>pnpm puzzles:import --approve-all</code> and{" "}
        <code>pnpm eval:import</code>.
      </p>
    );

  const rounds = planned.rounds.map((slug): PreviewRound => {
    const row = rows.find((r) => r.puzzle.slug === slug)!;
    const { puzzle } = row;
    const result = row.result!;
    const assets = parseAssets(puzzle.roundType, puzzle.assets);
    return {
      slug,
      title: ROUND_LABELS[puzzle.roundType],
      prompt: puzzle.prompt,
      figure: assets.kind === "none" ? null : <PuzzleFigure assets={assets} />,
      options: puzzle.options.map((option, index) => ({
        key: option.key,
        label: assets.kind === "grids" ? `Option ${index + 1}` : option.label,
        preview:
          assets.kind === "grids" && assets.optionGrids[option.key] ? (
            <GridImage
              fit
              svg={gridDocument(
                assets.optionGrids[option.key]!,
                `Option ${index + 1}`,
              )}
            />
          ) : undefined,
      })),
      waitForAnimation: assets.kind === "shell",
      answerKey: puzzle.answerKey,
      rule: puzzle.answerRule ?? "",
      bot: {
        runs: result.runs,
        correct: result.correct,
        graded: result.runs - result.unparseable - result.refused,
        modalWrongAnswer: result.modalWrongAnswer,
      },
    };
  });
  // From this database's results, like the real par.
  const { par } = botPar(
    rounds.map((r, i) => ({
      round: i + 1,
      runs: r.bot.graded,
      correct: r.bot.correct,
    })),
  );
  return (
    <>
      <h1 className="font-display text-lead font-bold">Day {planned.day}</h1>
      <RotationPlayer
        key={planned.day}
        day={planned.day}
        lastDay={rotation.days.length}
        par={par}
        rounds={rounds}
      />
    </>
  );
}

export default function RotationDayPage({ params }: DayProps) {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pt-6 pb-16"
    >
      <Link
        href="/dev/rotation"
        className="inline-flex min-h-11 items-center text-small font-semibold"
      >
        All days
      </Link>
      <Suspense fallback={<p role="status">Loading…</p>}>
        <Day params={params} />
      </Suspense>
    </main>
  );
}
