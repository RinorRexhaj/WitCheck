import { bossLabel, NAMES_ON_MAIN_SCREENS, ROUNDS_PER_DAY } from "@/lib/game";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache, Suspense } from "react";

import { BossDetails } from "@/components/game/boss-details";
import { ShareCard } from "@/components/game/share-card";
import { SiteHeader } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import { getDb } from "@/lib/db";
import { getPlayerId } from "@/lib/player-server";
import { challengeLine, humanityStatus, shareImagePath } from "@/lib/share";
import { getPublicDailySet } from "@/lib/daily";
import { loadSharedResult } from "@/lib/share-page";
import { formatDay, puzzleDay, type PuzzleDay } from "@/lib/time";

type ShareProps = PageProps<"/s/[id]">;

/** Today (server UTC) and who is looking, to decide what the card shows. */
async function viewer() {
  await connection();
  return { today: puzzleDay(new Date()), viewerId: await getPlayerId() };
}

/**
 * One load per request, shared by the metadata and the page body. Keyed by
 * primitives, so React's cache() can match the two calls.
 */
const loadShared = cache(
  (id: string, today: PuzzleDay, viewerId: string | null) =>
    loadSharedResult(getDb(), id, { today, viewerId }),
);

async function sharedFor(id: string) {
  const { today, viewerId } = await viewer();
  return loadShared(id, today, viewerId);
}

export async function generateMetadata({
  params,
}: ShareProps): Promise<Metadata> {
  const { id } = await params;
  const shared = await sharedFor(id);
  // Link unfurlers wait for metadata before the response starts, so they get
  // a real 404; browsers stream, so theirs stays 200 (review L4).
  if (!shared) notFound();
  const { card } = shared;
  const title = `WitCheck #${card.gameNumber} · Me ${card.score} – AI ${card.par ?? "?"}`;
  const description = `A Turing Trap result against ${bossLabel(shared.boss.displayName)}. Can you outwit today's AI?`;
  // Relative: made absolute with the layout's metadataBase (lib/site.ts).
  const image = shareImagePath(id);
  return {
    // The title already names WitCheck: skip the layout's " · WitCheck".
    title: { absolute: title },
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
  // viewer() awaits connection(), so the clock is read per request after it.
  const who = await viewer();
  const now = new Date();
  const today = who.today;
  const shared = await loadShared(id, who.today, who.viewerId);
  if (!shared) notFound();
  const { card, dayTally } = shared;
  // The two-second pitch: today's boss, from the server's UTC day (rule 2).
  const todaySet = await getPublicDailySet(getDb(), today, now);
  const sameDay = shared.day === today && todaySet !== null;
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-h2 leading-tight font-bold lg:text-4xl">
          {sameDay
            ? challengeLine(card.score, bossLabel(shared.boss.displayName))
            : todaySet
              ? NAMES_ON_MAIN_SCREENS
                ? `Today's boss is ${todaySet.boss.displayName}. Can you beat it?`
                : "Can you beat today's AI boss?"
              : "Can you outwit today's AI?"}
        </h1>
        <p className="text-muted">
          Turing Trap: {ROUNDS_PER_DAY} puzzles, about 2 minutes, against a real
          AI model run ahead of time. A friend shared this result
          {sameDay ? "" : ` from ${formatDay(shared.day)}`}.
        </p>
      </div>
      <ShareCard
        gameNumber={String(card.gameNumber)}
        bossName={card.bossName}
        meScore={String(card.score)}
        aiScore={card.par === null ? "?" : String(card.par)}
        meRounds={card.meRounds}
        aiRounds={card.aiRounds ?? card.meRounds.map(() => null)}
        status={humanityStatus(
          dayTally.beat,
          dayTally.lost,
          `on ${formatDay(shared.day)}`,
        )}
      />
      <BossDetails
        boss={shared.boss}
        href={shared.day === today ? undefined : "/rules#bosses-so-far"}
      />
      {shared.bossHidden ? (
        <p className="rounded-card border-[1.5px] border-dashed border-dash p-3 text-small text-muted">
          The boss&apos;s score stays hidden until you finish today&apos;s run,
          so it can&apos;t spoil your game.
        </p>
      ) : null}
      <Button asChild size="lg">
        <Link href="/play">Take on today&apos;s boss</Link>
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
