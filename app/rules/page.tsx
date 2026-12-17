import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { EmptyState } from "@/components/game/empty-state";
import { SiteHeader } from "@/components/site/site-header";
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
    <>
      <section
        id="todays-boss"
        aria-labelledby="boss-heading"
        className="flex scroll-mt-6 flex-col gap-3"
      >
        <h2 id="boss-heading" className="font-display text-xl font-bold">
          {rules ? `Today's boss: ${rules.boss.displayName}` : "Today's boss"}
        </h2>
        {rules ? (
          <>
            {rules.runs.sources.includes("fake") ? (
              <p className="rounded-card border-[1.5px] border-dashed border-dash p-3 text-sm">
                Today uses FAKE development data: no model was called, and these
                results say nothing about any real AI.
              </p>
            ) : null}
            <dl className="grid gap-x-6 gap-y-2 rounded-card border-[1.5px] border-line bg-surface p-4 sm:grid-cols-[max-content_1fr] lg:p-6">
              {runDetails(rules.boss, rules.runs).map(([term, value]) => (
                <div key={term} className="contents">
                  <dt className="font-semibold">{term}</dt>
                  <dd className="text-muted">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-muted">
              Turing Trap #{rules.gameNumber} · {formatDbDay(rules.day)} ·{" "}
              {TIER_LABELS[rules.boss.tier]} tier. The boss&apos;s raw answers
              appear on your results once you finish.
            </p>
          </>
        ) : (
          <EmptyState
            title="No boss today yet"
            description="Today's puzzles have not been published. Check back soon."
          />
        )}
      </section>

      <section
        id="bosses-so-far"
        aria-labelledby="history-heading"
        className="flex flex-col gap-3"
      >
        <h2 id="history-heading" className="font-display text-xl font-bold">
          Bosses so far
        </h2>
        {history.length === 0 ? (
          <EmptyState
            title="No bosses yet"
            description="Every boss appears here after its first day."
          />
        ) : (
          <>
            {/* Phones: cards, as on the roster; the table needs the width. */}
            <ul className="flex flex-col gap-2 sm:hidden">
              {history.map((boss) => (
                <li
                  key={boss.modelId}
                  className="flex flex-col gap-1 rounded-card border-[1.5px] border-line bg-surface p-3 text-sm"
                >
                  <span className="text-body font-semibold">
                    {boss.displayName}
                  </span>
                  <span className="font-mono text-xs break-words text-muted">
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
            <div className="hidden overflow-x-auto rounded-card border-[1.5px] border-line bg-surface sm:block">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-faint text-micro tracking-[0.06em] text-muted uppercase">
                    <th className="px-4 py-3 font-semibold">Model</th>
                    <th className="px-3 py-3 font-semibold">Tier</th>
                    <th className="px-3 py-3 font-semibold">Days as boss</th>
                    <th className="px-3 py-3 font-semibold">How it was run</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((boss) => (
                    <tr
                      key={boss.modelId}
                      className="border-b border-faint last:border-b-0"
                    >
                      <th scope="row" className="px-4 py-3 font-semibold">
                        {boss.displayName}
                        <span className="block font-mono text-xs font-normal text-muted">
                          {boss.modelId}
                        </span>
                      </th>
                      <td className="px-3 py-3">{TIER_LABELS[boss.tier]}</td>
                      <td className="px-3 py-3">
                        {boss.days}
                        <span className="block text-xs text-muted">
                          {bossDays(boss)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {bossSources(boss)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  );
}

export default function RulesPage() {
  return (
    <>
      <SiteHeader current="/rules" />
      <main
        id="main"
        className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-5 pt-6 pb-10 lg:px-8 lg:pt-10"
      >
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-h2 font-bold lg:text-4xl">
            Rules of engagement
          </h1>
          <p className="text-muted">
            Exactly how each AI boss was run, so anyone can check the results.
          </p>
        </div>

        <nav aria-label="On this page">
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-small">
            {[
              ["#how-it-works", "How it works"],
              ["#todays-boss", "Today's boss"],
              ["#bosses-so-far", "Bosses so far"],
              ["#grading", "Grading"],
            ].map(([href, text]) => (
              <li key={href}>
                <a
                  href={href}
                  className="inline-flex min-h-11 items-center font-semibold text-ink"
                >
                  {text}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="flex flex-col gap-3"
        >
          <h2 id="how-heading" className="font-display text-xl font-bold">
            How it works
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>
              Every day at 00:00 UTC there are five new rounds, the same for
              everyone.
            </li>
            <li>
              Each day has one boss: a real AI model, run ahead of time. Nobody
              plays the model live.
            </li>
            <li>
              Every puzzle is run several times. The boss&apos;s result is a
              pass rate over those runs, never a single cherry-picked answer.
            </li>
            <li>
              Rounds 1 to 4 are worth 1 point and round 5 is worth 2. The
              boss&apos;s par is its expected score from its pass rates (2.5
              rounds down to 2). You beat the boss by scoring more than its par;
              a tie goes to the boss.
            </li>
            <li>
              Bosses run at their default reasoning setting. They are not
              weakened to make them lose.
            </li>
            <li>
              We do choose puzzles this AI finds hard. Rounds 4 and 5 are
              picture puzzles, and round 5 is always one it got right at most
              half the time when we tested it. So beating the boss shows where
              people still see better, not that the AI is worse at everything.
            </li>
            <li>
              The picture puzzles have to be seen: describing them in words
              would give the answer away. Screen readers get a short description
              of each picture.
            </li>
            <li>
              You see the boss&apos;s raw, unedited answers on your results,
              once you finish.
            </li>
          </ul>
        </section>

        <Suspense
          fallback={
            <p role="status" className="text-sm text-muted">
              Loading today&apos;s boss…
            </p>
          }
        >
          <TodayBoss />
        </Suspense>

        <section
          id="grading"
          aria-labelledby="grading-heading"
          className="flex flex-col gap-3"
        >
          <h2 id="grading-heading" className="font-display text-xl font-bold">
            How answers are parsed and graded
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>
              Every model gets the same short prompt: the puzzle, the three
              options and the instruction to end with one line,{" "}
              <code className="font-mono text-sm">Final answer: X</code>.
              Puzzles with a picture send an image from the same drawing players
              see; for the shell game, the animation as numbered frames.
            </li>
            <li>
              The last <code className="font-mono text-sm">Final answer</code>{" "}
              line counts. It is graded against the puzzle&apos;s one correct
              option.
            </li>
            <li>
              A reply with no clear final answer, or a refusal, is recorded as
              such and is never counted as wrong. Pass rates are over the
              replies that gave an answer.
            </li>
            <li>
              Every puzzle has one unambiguous answer, checked by code or by a
              written rule. Every reply is stored unedited and never changed.
            </li>
          </ul>
        </section>
      </main>
    </>
  );
}
