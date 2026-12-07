import type { Metadata } from "next";

import { SiteHeader } from "@/components/site/site-header";

export const metadata: Metadata = { title: "Rules of engagement" };

const RUN_DETAILS: [string, string][] = [
  ["Provider", "[PROVIDER]"],
  ["Exact model ID", "[MODEL ID]"],
  ["Reasoning / thinking setting", "[SETTING] (the model's default)"],
  ["Max tokens", "[N]"],
  ["Sampling settings", "[SETTINGS] (where the API supports them)"],
  ["System prompt", "[NONE]"],
  ["Runs per puzzle", "[N] (3, or 10 when the first runs disagree)"],
  ["Runs made between", "[DATE] and [DATE]"],
];

export default function RulesPage() {
  return (
    <>
      <SiteHeader current="/rules" />
      <main
        id="main"
        className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-5 pt-6 pb-10 lg:px-8 lg:pt-10"
      >
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[28px] font-bold lg:text-4xl">
            Rules of engagement
          </h1>
          <p className="text-muted">
            Exactly how each AI boss was run, so anyone can check the results.
          </p>
        </div>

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
              Each day has one boss: a real AI model, run through its official
              API ahead of time. Nobody plays the model live.
            </li>
            <li>
              Every puzzle is run several times. The boss&apos;s result is a
              pass rate over those runs, never a single cherry-picked answer.
            </li>
            <li>
              Flagship models run at their default reasoning setting. They are
              not weakened to make them lose.
            </li>
            <li>
              You see the boss&apos;s raw, unedited answers after you play each
              round.
            </li>
          </ul>
        </section>

        <section aria-labelledby="boss-heading" className="flex flex-col gap-3">
          <h2 id="boss-heading" className="font-display text-xl font-bold">
            Today&apos;s boss: [BOSS]
          </h2>
          <dl className="grid gap-x-6 gap-y-2 rounded-2xl border-[1.5px] border-line bg-surface p-4 sm:grid-cols-[max-content_1fr] lg:p-6">
            {RUN_DETAILS.map(([term, value]) => (
              <div key={term} className="contents">
                <dt className="font-semibold">{term}</dt>
                <dd className="text-muted">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section
          aria-labelledby="grading-heading"
          className="flex flex-col gap-3"
        >
          <h2 id="grading-heading" className="font-display text-xl font-bold">
            How answers are parsed and graded
          </h2>
          <p>
            Each response is parsed into one of the puzzle&apos;s answer keys. A
            response that cannot be parsed is flagged and reviewed; it is not
            counted as wrong automatically. Every puzzle has one unambiguous
            answer that can be checked by code or a written rule.
          </p>
          <p className="text-muted">
            [PLACEHOLDER] Parsing details per round type.
          </p>
        </section>
      </main>
    </>
  );
}
