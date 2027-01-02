import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/game/empty-state";
import { ShareActions } from "@/components/game/share-actions";
import { ShareCard } from "@/components/game/share-card";
import { PageShell } from "@/components/site/page-shell";
import { StreakSlot } from "@/components/site/streak-slot";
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
    <PageShell trailing={<StreakSlot />} className="max-w-2xl">
      <div className="flex items-center gap-3">
        <Link
          href="/results"
          aria-label="Back to results"
          className="flex size-11 shrink-0 keycap items-center justify-center rounded-card bg-surface text-ink hover:bg-chip"
        >
          <ArrowLeft aria-hidden size={16} />
        </Link>
        <h1 className="font-display text-display font-extrabold text-balance">
          Share your result
        </h1>
      </div>
      <Suspense fallback={<p role="status">Loading…</p>}>
        <ShareContent />
      </Suspense>
    </PageShell>
  );
}
