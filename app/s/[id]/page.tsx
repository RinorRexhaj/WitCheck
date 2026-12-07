import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ShareCard } from "@/components/game/share-card";
import { SiteHeader } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import { getDb } from "@/lib/db";
import { humanityStatus } from "@/lib/share";
import { loadSharedResult } from "@/lib/share-page";
import { formatDay } from "@/lib/time";

type ShareProps = PageProps<"/s/[id]">;

/** Absolute site origin for link previews, from the request. */
async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function generateMetadata({
  params,
}: ShareProps): Promise<Metadata> {
  const { id } = await params;
  const shared = await loadSharedResult(getDb(), id);
  if (!shared) return { title: "Result not found" };
  const { card } = shared;
  const title = `WitCheck #${card.gameNumber} · Me ${card.score} – AI ${card.par}`;
  const description = `A Turing Trap result against ${card.bossName}. Can you outwit today's AI?`;
  const image = `${await origin()}/api/og?share=${encodeURIComponent(id)}`;
  return {
    title,
    description,
    robots: { index: false },
    openGraph: {
      title,
      description,
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

async function SharedContent({ params }: Pick<ShareProps, "params">) {
  const { id } = await params;
  const shared = await loadSharedResult(getDb(), id);
  if (!shared) notFound();
  const { card, dayTally } = shared;
  return (
    <>
      <h1 className="font-display text-[22px] font-bold lg:text-[28px]">
        A Turing Trap result
      </h1>
      <ShareCard
        gameNumber={String(card.gameNumber)}
        bossName={card.bossName}
        meScore={String(card.score)}
        aiScore={String(card.par)}
        meRounds={card.meRounds}
        aiRounds={card.aiRounds}
        status={humanityStatus(
          dayTally.beat,
          dayTally.lost,
          `on ${formatDay(shared.day)}`,
        )}
        url=""
      />
      <Button asChild size="lg">
        <Link href="/">Take on today&apos;s boss</Link>
      </Button>
      <p className="text-center text-xs text-muted">
        Squares show which rounds were solved, never the answers.
      </p>
    </>
  );
}

export default function SharedResultPage({ params }: ShareProps) {
  return (
    <>
      <SiteHeader />
      <main
        id="main"
        className="mx-auto flex w-full max-w-xl flex-col gap-4 px-5 pt-5 pb-7 lg:pt-10"
      >
        <Suspense fallback={<p role="status">Loading…</p>}>
          <SharedContent params={params} />
        </Suspense>
      </main>
    </>
  );
}
