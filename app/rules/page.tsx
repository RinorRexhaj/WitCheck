import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

import { EmptyState } from "@/components/game/empty-state";
import { PageIntro, PageShell } from "@/components/site/page-shell";
import { StreakSlot } from "@/components/site/streak-slot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { RunSource } from "@/db/schema";
import { getDb } from "@/lib/db";
import { TIER_LABELS } from "@/lib/game";
import { loadBossHistory, loadTodayRules, type RunSummary } from "@/lib/rules";
import { formatDbDay, formatRecordDate, puzzleDay } from "@/lib/time";

export const metadata: Metadata = {
  title: "Rules of engagement",
  description:
    "How each AI boss in Turing Trap was run: the exact model, provider, settings and number of runs, and how answers are graded.",
  alternates: { canonical: "/rules" },
};

const SOURCE_LABELS: Record<RunSource, string> = {
  api_batch: "Official API, run in a batch ahead of time",
  manual_chat: "Tested by hand in a chat app",
  fake: "FAKE development data, no model was called",
};

const list = (values: string[]) => values.join(" · ");
/** "7 Dec 2026", or "7 Dec 2026 to 9 Dec 2026". */
function runDates({ firstRunAt, lastRunAt }: RunSummary): string {
  if (!firstRunAt) return "no runs yet";
  const first = formatRecordDate(firstRunAt);
  const last = lastRunAt ? formatRecordDate(lastRunAt) : first;
  return `${first === last ? first : `${first} to ${last}`} (UTC)`;
}

type BossHistory = Awaited<ReturnType<typeof loadBossHistory>>[number];

const bossDays = (boss: BossHistory) =>
  boss.firstDay === boss.lastDay
    ? formatDbDay(boss.firstDay)
    : `${formatDbDay(boss.firstDay)} to ${formatDbDay(boss.lastDay)}`;
const bossSources = (boss: BossHistory) =>
  boss.sources.length
    ? list(boss.sources.map((s) => SOURCE_LABELS[s]))
    : "no runs recorded";

function runDetails(
  boss: { provider: string; modelId: string },
  runs: RunSummary,
) {
  const manual = runs.sources.includes("manual_chat");
  const rows: [string, string][] = [
    ["Provider", boss.provider],
    [
      "Exact model ID",
      runs.allVerified
        ? boss.modelId
        : manual
          ? `${boss.modelId} (tester label; model as shown by the app: ${list(runs.settings.modelShown)}, ID shown: ${list(runs.settings.modelIdShown)}; not verified)`
          : `${boss.modelId} (not verified)`,
    ],
    ["How it was run", list(runs.sources.map((s) => SOURCE_LABELS[s]))],
  ];
  if (manual) rows.push(["Chat app", list(runs.settings.apps)]);
  rows.push(
    ["Reasoning / thinking setting", list(runs.settings.reasoning)],
    ["Max tokens", list(runs.settings.maxTokens)],
    ["System prompt", list(runs.settings.systemPrompt)],
    [
      "Runs per puzzle",
      runs.runsPerPuzzle
        ? runs.runsPerPuzzle.min === runs.runsPerPuzzle.max
          ? String(runs.runsPerPuzzle.min)
          : `${runs.runsPerPuzzle.min}–${runs.runsPerPuzzle.max}`
        : "no runs yet",
    ],
    ["Runs made", runDates(runs)],
  );
  return rows;
}

async function TodayBoss() {
  await connection();
  const now = new Date();
  const today = puzzleDay(now);
  const db = getDb();
  const [rules, history] = await Promise.all([
    loadTodayRules(db, today, now),
    loadBossHistory(db, today, now),
  ]);

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-stretch lg:gap-6">
      <Card id="todays-boss" variant="raised" aria-labelledby="boss-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="boss-heading" className="font-display text-h2 font-bold">
            {rules ? `Today's boss: ${rules.boss.displayName}` : "Today's boss"}
          </h2>
          {rules ? (
            <Badge mono variant="accent">
              {TIER_LABELS[rules.boss.tier]}
            </Badge>
          ) : null}
        </div>
        {rules ? (
          <>
            {rules.runs.sources.includes("fake") ? (
              <p className="rounded-card border border-dashed border-dash p-3 text-small">
                Today uses FAKE development data: no model was called, and these
                results say nothing about any real AI.
              </p>
            ) : null}
            <dl className="flex flex-col divide-y divide-line text-small">
              {runDetails(rules.boss, rules.runs).map(([term, value]) => (
                <div
                  key={term}
                  className="flex flex-wrap justify-between gap-x-6 gap-y-0.5 py-2.5"
                >
                  <dt className="font-semibold">{term}</dt>
                  <dd className="min-w-0 break-words text-muted sm:text-right">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-auto text-small text-muted">
              Turing Trap #{rules.gameNumber} · {formatDbDay(rules.day)}. The
              boss&apos;s raw answers appear on your results once you finish.
            </p>
          </>
        ) : (
          <EmptyState
            title="No boss today yet"
            description="Today's puzzles have not been published. Check back soon."
          />
        )}
      </Card>

      <Card id="bosses-so-far" aria-labelledby="history-heading">
        <h2 id="history-heading" className="font-display text-h2 font-bold">
          Bosses so far
        </h2>
        {history.length === 0 ? (
          <EmptyState
            title="No bosses yet"
            description="Every boss appears here after its first day."
          />
        ) : (
          <>
            {/* Phones: a list, as on the roster; the table needs the width. */}
            <ul className="flex flex-col divide-y divide-line sm:hidden">
              {history.map((boss) => (
                <li
                  key={boss.modelId}
                  className="flex flex-col gap-1 py-3 text-small"
                >
                  <span className="text-body font-semibold">
                    {boss.displayName}
                  </span>
                  <span className="font-mono text-eyebrow break-words text-muted">
                    {boss.modelId}
                  </span>
                  <span>
                    {TIER_LABELS[boss.tier]} · {boss.days} day
                    {boss.days === 1 ? "" : "s"} as boss ({bossDays(boss)})
                  </span>
                  <span className="text-muted">{bossSources(boss)}</span>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[440px] text-left text-small">
                <thead>
                  <tr className="border-b border-line eyebrow">
                    <th className="py-3 pr-3 font-semibold">Model</th>
                    <th className="px-3 py-3 font-semibold">Tier</th>
                    <th className="px-3 py-3 font-semibold">Days as boss</th>
                    <th className="py-3 pl-3 font-semibold">How it was run</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((boss) => (
                    <tr
                      key={boss.modelId}
                      className="border-b border-line last:border-b-0"
                    >
                      <th scope="row" className="py-3 pr-3 font-semibold">
                        {boss.displayName}
                        <span className="block font-mono text-eyebrow font-normal text-muted">
                          {boss.modelId}
                        </span>
                      </th>
                      <td className="px-3 py-3">{TIER_LABELS[boss.tier]}</td>
                      <td className="px-3 py-3">
                        {boss.days}
                        <span className="block text-eyebrow text-muted">
                          {bossDays(boss)}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-muted">
                        {bossSources(boss)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

const JUMPS = [
  ["#how-it-works", "How it works"],
  ["#todays-boss", "Today's boss"],
  ["#bosses-so-far", "Bosses so far"],
  ["#grading", "Parsing and grading"],
] as const;

/** A numbered card: its number and name, then the rule in full. */
function Rule({
  number,
  name,
  children,
}: {
  number: number;
  name: string;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-panel border border-line bg-surface p-4 text-small sm:p-6">
      <h3 className="eyebrow text-accent">
        {String(number).padStart(2, "0")} · {name}
      </h3>
      {children}
    </li>
  );
}

export default function RulesPage() {
  return (
    <PageShell current="/rules" trailing={<StreakSlot />}>
      <PageIntro title="Rules of engagement">
        Exactly how each AI boss was run, so anyone can check the results.
      </PageIntro>

      <nav aria-label="On this page" className="-mt-2">
        <ul className="flex flex-wrap gap-1">
          {JUMPS.map(([href, text]) => (
            <li key={href}>
              <Button asChild variant="outline" size="sm">
                <a href={href}>{text}</a>
              </Button>
            </li>
          ))}
        </ul>
      </nav>

      <section
        id="how-it-works"
        aria-labelledby="how-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="how-heading" className="font-display text-h2 font-bold">
          How it works
        </h2>
        <ol className="grid gap-4 md:grid-cols-2">
          <Rule number={1} name="Daily cadence">
            <p>
              Every day at 00:00 UTC there are five new rounds, the same for
              everyone.
            </p>
            <p>
              Each day has one boss: a real AI model, run ahead of time. Nobody
              plays the model live.
            </p>
          </Rule>
          <Rule number={2} name="Scoring and par">
            <p>
              Every puzzle is run several times. The boss&apos;s result is a
              pass rate over those runs, never a single cherry-picked answer.
            </p>
            <p>
              Rounds 1 to 4 are worth 1 point and round 5 is worth 2. The
              boss&apos;s par is its expected score from its pass rates (2.5
              rounds down to 2). You beat the boss by scoring more than its par;
              a tie goes to the boss.
            </p>
          </Rule>
          <Rule number={3} name="Fair fight">
            <p>
              Bosses run at their default reasoning setting. They are not
              weakened to make them lose.
            </p>
            <p>
              We do choose puzzles this AI finds hard. Rounds 4 and 5 are
              picture puzzles, and round 5 is always one it got right at most
              half the time when we tested it. So beating the boss shows where
              people still see better, not that the AI is worse at everything.
            </p>
          </Rule>
          <Rule number={4} name="Full transparency">
            <p>
              The picture puzzles have to be seen: describing them in words
              would give the answer away. Screen readers get a short description
              of each picture.
            </p>
            <p>
              You see the boss&apos;s raw, unedited answers on your results,
              once you finish.
            </p>
          </Rule>
        </ol>
      </section>

      <Suspense
        fallback={
          <p role="status" className="text-small text-muted">
            Loading today&apos;s boss…
          </p>
        }
      >
        <TodayBoss />
      </Suspense>

      <section
        id="grading"
        aria-labelledby="grading-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="grading-heading" className="font-display text-h2 font-bold">
          How answers are parsed and graded
        </h2>
        <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Rule number={1} name="Shared prompt">
            <p>
              Every model gets the same short prompt: the puzzle, the three
              options and the instruction to end with one line,{" "}
              <code className="font-mono text-accent">Final answer: X</code>.
            </p>
            <p>
              Puzzles with a picture send an image from the same drawing players
              see; for the shell game, the animation as numbered frames.
            </p>
          </Rule>
          <Rule number={2} name="Final line">
            <p>
              The last{" "}
              <code className="font-mono text-accent">Final answer</code> line
              counts. It is graded against the puzzle&apos;s one correct option.
            </p>
          </Rule>
          <Rule number={3} name="Refusals">
            <p>
              A reply with no clear final answer, or a refusal, is recorded as
              such and is never counted as wrong. Pass rates are over the
              replies that gave an answer.
            </p>
          </Rule>
          <Rule number={4} name="Unedited logs">
            <p>
              Every puzzle has one unambiguous answer, checked by code or by a
              written rule. Every reply is stored unedited and never changed.
            </p>
          </Rule>
        </ol>
      </section>
    </PageShell>
  );
}
