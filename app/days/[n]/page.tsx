import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { OptionBadge, OptionKey } from "@/components/game/option-badge";
import { GridImage, PuzzleFigure } from "@/components/game/puzzle-figure";
import { SiteHeader } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import type { ArchivedDay, ArchivedRound } from "@/lib/archive";
import { cachedArchivedDay } from "@/lib/archive-cache";
import { ROUND_LABELS, TIER_LABELS } from "@/lib/game";
import { gridDocument } from "@/lib/puzzles/grid/grid";
import { formatDbDay, formatRecordDate, puzzleDay } from "@/lib/time";

type DayProps = PageProps<"/days/[n]">;

const SOURCE_LABELS: Record<ArchivedRound["runs"][number]["source"], string> = {
  api_batch: "API run",
  manual_chat: "Tested by hand in a chat app",
  fake: "FAKE development run, no model was called",
};

/** The day for a game number, if it's finished (server UTC, rule 2). */
async function dayFor(params: DayProps["params"]) {
  const { n } = await params;
  if (!/^\d{1,6}$/.test(n)) return null;
  await connection();
  return cachedArchivedDay(Number(n), puzzleDay(new Date()));
}

export async function generateMetadata({
  params,
}: DayProps): Promise<Metadata> {
  const day = await dayFor(params);
  // Link unfurlers wait for metadata, so they get a real 404.
  if (!day) notFound();
  const title = `Turing Trap #${day.gameNumber}: humans vs ${day.boss.displayName}`;
  const description = `${formatDbDay(day.day)}: five puzzles against ${day.boss.displayName}, its answers, and how people did.`;
  return {
    title: { absolute: `${title} · WitCheck` },
    description,
    alternates: { canonical: `/days/${day.gameNumber}` },
    openGraph: {
      title,
      description,
      images: [
        {
          url: `/days/${day.gameNumber}/card.png`,
          width: 1200,
          height: 630,
        },
      ],
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

function verdict(day: ArchivedDay): string {
  if (day.humans === null) return "Too few counted games to call the day.";
  const { beat, lost } = day.humans;
  return beat > lost
    ? `Humans won the day: ${beat} games beat the boss, ${lost} lost.`
    : `The boss won the day: ${lost} games lost to it, ${beat} beat it.`;
}

function Round({ round }: { round: ArchivedRound }) {
  const badge = (key: string | null) => {
    const index = round.options.findIndex((o) => o.key === key);
    if (index < 0) return "None";
    const grid =
      round.assets.kind === "grids" ? round.assets.optionGrids[key!] : null;
    return (
      <OptionBadge
        index={index}
        label={grid ? `Option ${index + 1}` : round.options[index]!.label}
        picture={
          grid ? (
            <GridImage svg={gridDocument(grid, `Option ${index + 1}`)} />
          ) : undefined
        }
      />
    );
  };
  const numbers = Object.fromEntries(
    round.options.map((o, i) => [o.key, i + 1]),
  );
  return (
    <section
      aria-labelledby={`round-${round.round}`}
      className="flex flex-col gap-3 rounded-card border-[1.5px] border-line bg-surface p-4 lg:p-5"
    >
      <h2
        id={`round-${round.round}`}
        className="text-eyebrow font-semibold tracking-[0.08em] text-muted uppercase"
      >
        Round {round.round} · {ROUND_LABELS[round.roundType]}
        {round.points > 1 ? " · double points" : ""}
      </h2>
      <p className="font-display text-lead font-bold">{round.prompt}</p>
      {round.assets.kind !== "none" ? (
        <PuzzleFigure assets={round.assets} />
      ) : null}
      <ol className="flex flex-col gap-1.5">
        {round.options.map((o) => (
          <li key={o.key} className="flex items-center gap-2">
            {badge(o.key)}
            {o.key === round.correctAnswer ? (
              <span className="rounded-tile bg-accent-soft px-2 py-0.5 text-small font-semibold text-ink">
                Correct
              </span>
            ) : null}
          </li>
        ))}
      </ol>
      {round.answerRule ? (
        <p className="text-sm">
          <span className="text-muted">Why: </span>
          {round.answerRule}
        </p>
      ) : null}
      {/* A div: a grid answer renders a picture, which can't sit in a <p>. */}
      <div className="text-sm">
        <span className="text-muted">The boss: </span>
        {round.bot.graded === 0
          ? "no graded runs"
          : `right in ${round.bot.correct} of ${round.bot.graded} graded runs (${round.bot.solved ? "solved" : "not solved"})`}
        {round.bot.modalWrongAnswer ? (
          <>
            <span className="text-muted">; most common wrong answer: </span>
            {badge(round.bot.modalWrongAnswer)}
          </>
        ) : null}
      </div>
      <p className="text-sm">
        <span className="text-muted">People: </span>
        {round.humans === null
          ? "too few counted games to show"
          : `${Math.round((100 * round.humans.correct) / round.humans.total)}% right (${round.humans.correct} of ${round.humans.total})`}
      </p>
      {round.credit ? (
        <p className="text-sm text-muted">Puzzle idea by {round.credit}</p>
      ) : null}
      {round.runs.length ? (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">
            Show the boss&apos;s answers ({round.runs.length})
          </summary>
          <div className="flex flex-col gap-3 pt-2">
            {round.runs.map((run, index) => (
              <div
                key={`${run.runIndex}-${run.runAt}`}
                className="flex flex-col gap-1"
              >
                <p className="text-small">
                  <span className="text-muted">
                    Run {index + 1} of {round.runs.length} ·{" "}
                  </span>
                  <strong className="font-semibold">
                    {run.parseStatus === "parsed" ? (
                      <>
                        <OptionKey
                          number={
                            numbers[run.parsedAnswer ?? ""] ??
                            run.parsedAnswer ??
                            "?"
                          }
                        />{" "}
                        {run.isCorrect ? "right" : "wrong"}
                      </>
                    ) : run.parseStatus === "refused" ? (
                      "refused (not counted)"
                    ) : (
                      "no clear answer (not counted)"
                    )}
                  </strong>
                </p>
                <p className="text-xs text-muted">
                  {SOURCE_LABELS[run.source]}
                  {run.modelIdVerified
                    ? ""
                    : " · model version not verified"} ·{" "}
                  {formatRecordDate(run.runAt)}
                </p>
                <pre className="max-h-64 overflow-auto rounded-lg border border-dashed border-dash bg-bg p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-muted">
                  {run.rawResponse}
                </pre>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}

async function DayContent({ params }: Pick<DayProps, "params">) {
  const day = await dayFor(params);
  if (!day) notFound();
  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-eyebrow font-semibold tracking-[0.08em] text-muted uppercase">
          {formatDbDay(day.day)}
        </p>
        <h1 className="font-display text-h2 font-bold lg:text-4xl">
          Turing Trap #{day.gameNumber}: humans vs {day.boss.displayName}
        </h1>
        <p className="text-muted">
          {TIER_LABELS[day.boss.tier]} boss from {day.boss.provider} · par{" "}
          {day.par} of 6. {verdict(day)}
        </p>
        <p className="text-small text-muted">
          How each boss was run:{" "}
          <Link href="/rules" className="underline">
            Rules of engagement
          </Link>
          .
        </p>
      </div>
      {day.rounds.map((round) => (
        <Round key={round.round} round={round} />
      ))}
      <nav
        aria-label="Other days"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        {day.previous ? (
          <Link
            href={`/days/${day.previous}`}
            className="inline-flex min-h-11 items-center underline"
          >
            ← #{day.previous}
          </Link>
        ) : (
          <span />
        )}
        <Link
          href="/days"
          className="inline-flex min-h-11 items-center underline"
        >
          All past days
        </Link>
        {day.next ? (
          <Link
            href={`/days/${day.next}`}
            className="inline-flex min-h-11 items-center underline"
          >
            #{day.next} →
          </Link>
        ) : (
          <span />
        )}
      </nav>
      <Button asChild size="lg">
        <Link href="/play">Play today&apos;s rounds</Link>
      </Button>
    </>
  );
}

export default function ArchivedDayPage({ params }: DayProps) {
  return (
    <>
      <SiteHeader current="/days" />
      <main
        id="main"
        className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-5 pt-6 pb-10 lg:px-8 lg:pt-10"
      >
        <Suspense fallback={<p className="text-muted">Loading the day…</p>}>
          <DayContent params={params} />
        </Suspense>
      </main>
    </>
  );
}
