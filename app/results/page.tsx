import type { Metadata } from "next";
import Link from "next/link";

import { ResultsRow } from "@/components/game/results-row";
import { ShareCard } from "@/components/game/share-card";
import { TugOfWarBar } from "@/components/game/tug-of-war-bar";
import { SiteHeader } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import { ROUND_LABELS, ROUND_TYPES } from "@/lib/game";

export const metadata: Metadata = { title: "Results" };

const PLACEHOLDER_ROUNDS: (boolean | null)[] = [null, null, null, null, null];

const shareCard = (
  <ShareCard
    gameNumber="[N]"
    bossName="[BOSS]"
    meScore="[N]"
    aiScore="[N]"
    meRounds={PLACEHOLDER_ROUNDS}
    aiRounds={PLACEHOLDER_ROUNDS}
    status="Humanity is [winning / losing] today · [XX]%"
    url="[WitCheck URL]"
  />
);

const tugOfWar = (
  <TugOfWarBar
    humansLabel="Humanity [XX]%"
    aiLabel="Silicon [XX]%"
    humansShare={null}
  />
);

export default function ResultsPage() {
  return (
    <>
      <SiteHeader subtitle="Daily #[N] · results" />
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-5 pt-4 pb-7 lg:flex-row lg:flex-wrap lg:items-start lg:gap-8 lg:px-8 lg:pt-8"
      >
        <section className="flex min-w-0 flex-col gap-3 lg:flex-[1_1_560px] lg:gap-5">
          <div className="flex flex-col items-center gap-1.5 rounded-2xl border-[1.5px] border-line bg-surface p-3 text-center lg:flex-row lg:flex-wrap lg:items-end lg:gap-6 lg:border-0 lg:bg-transparent lg:p-0 lg:text-left">
            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
                You vs [BOSS]
              </p>
              <h1 className="font-display text-[40px] leading-none font-bold lg:text-[64px]">
                <span className="text-accent">[N]</span> – [N]
                <span className="sr-only"> (you, then the boss)</span>
              </h1>
            </div>
            <div className="flex flex-col gap-1 lg:pb-1.5">
              <p className="text-sm font-semibold lg:text-lg">
                [You beat today&apos;s boss / The boss won today]
              </p>
              <p className="text-xs text-muted lg:text-sm">
                Bot&apos;s par was [N] / 5 · record vs [BOSS] now [W]–[L]
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border-[1.5px] border-line bg-surface">
            <div
              aria-hidden
              className="grid grid-cols-[1fr_56px_72px_28px] gap-2 border-b border-faint px-3.5 py-2.5 text-[11px] font-semibold tracking-[0.06em] text-muted uppercase lg:grid-cols-[1fr_80px_100px_220px_32px] lg:gap-3 lg:px-[18px] lg:py-3"
            >
              <span>Round</span>
              <span>You</span>
              <span>Bot runs</span>
              <span className="hidden lg:inline">Most common wrong answer</span>
              <span />
            </div>
            <ul aria-label="Rounds">
              {ROUND_TYPES.map((type, index) => (
                <ResultsRow
                  key={type}
                  name={`${index + 1} · ${ROUND_LABELS[type]}`}
                  you="[Won / Lost]"
                  botRuns="[N] / [N]"
                  modalWrongAnswer="[MODAL ANSWER]"
                  rawResponse="[Raw, unedited model response · run [N] of [N]]"
                  defaultOpen={index === 0}
                />
              ))}
            </ul>
          </div>

          <div className="lg:hidden">{tugOfWar}</div>

          <div className="grid grid-cols-2 gap-2.5 lg:hidden">
            <Button asChild>
              <Link href="/share">Share result</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/roster">Boss roster</Link>
            </Button>
          </div>

          <p className="text-center text-xs text-muted lg:text-left lg:text-[13px]">
            Model ID, date and settings for every run:{" "}
            <Link href="/rules" className="text-ink">
              Rules of engagement
            </Link>
          </p>
        </section>

        <aside
          aria-label="Share"
          className="hidden min-w-0 flex-col gap-5 lg:flex lg:flex-[1_1_340px]"
        >
          {shareCard}
          <div className="grid grid-cols-2 gap-2.5">
            <Button type="button" aria-disabled="true">
              Copy text
            </Button>
            <Button type="button" variant="outline" aria-disabled="true">
              Save image
            </Button>
          </div>
          {tugOfWar}
          <p className="rounded-[14px] border-[1.5px] border-dashed border-dash p-3.5 text-sm leading-normal text-muted">
            Next boss: [MODEL] on [DAY]. Come back in [HH:MM].
          </p>
        </aside>
      </main>
    </>
  );
}
