import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/game/empty-state";
import { ShareActions } from "@/components/game/share-actions";
import { ShareCard } from "@/components/game/share-card";
import { SiteHeader } from "@/components/site/site-header";
import { loadMyDay } from "@/lib/my-day";
import { humanityStatus } from "@/lib/share";

// One player's own share card: not for search engines.
export const metadata: Metadata = {
  title: "Share",
  robots: { index: false },
};

async function ShareContent() {
  const { share, tally, sharePath } = await loadMyDay();
  if (!share) {
    return (
      <EmptyState
        title="Nothing to share yet"
        description="Finish today's five rounds to get your result card."
        action={{ href: "/play", label: "Play today's rounds" }}
      />
    );
  }
  return (
    <>
      <ShareCard
        gameNumber={String(share.gameNumber)}
        bossName={share.bossName}
        meScore={String(share.score)}
        aiScore={String(share.par)}
        meRounds={share.meRounds}
        aiRounds={share.aiRounds}
        status={humanityStatus(tally.today.beat, tally.today.lost)}
      />
      <ShareActions input={share} sharePath={sharePath} />
    </>
  );
}

export default function SharePage() {
  return (
    <>
      <SiteHeader />
      <main
        id="main"
        className="mx-auto flex w-full max-w-xl flex-col gap-4 px-5 pt-5 pb-7 lg:max-w-2xl lg:pt-10"
      >
        <div className="flex items-center gap-3">
          <Link
            href="/results"
            aria-label="Back to results"
            className="flex size-11 items-center justify-center rounded-tile border-[1.5px] border-line text-ink"
          >
            <ArrowLeft aria-hidden size={16} />
          </Link>
          <h1 className="font-display text-h2 font-bold lg:text-4xl">
            Share your result
          </h1>
        </div>
        <Suspense fallback={<p role="status">Loading…</p>}>
          <ShareContent />
        </Suspense>
      </main>
    </>
  );
}
