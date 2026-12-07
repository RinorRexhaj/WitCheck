import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ShareCard } from "@/components/game/share-card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Share" };

const PLACEHOLDER_ROUNDS: (boolean | null)[] = [null, null, null, null, null];

const TEXT_VERSION = `WitCheck #[N] · vs [BOSS]
Me [N] – AI [N]
Me [■■□■■]
AI [□□■■□]
[WitCheck URL]`;

export default function SharePage() {
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-xl flex-col gap-4 px-5 pt-5 pb-7 lg:max-w-2xl lg:pt-10"
    >
      <div className="flex items-center gap-3">
        <Link
          href="/results"
          aria-label="Back to results"
          className="flex size-11 items-center justify-center rounded-[10px] border-[1.5px] border-line text-ink"
        >
          <ArrowLeft aria-hidden size={16} />
        </Link>
        <h1 className="font-display text-[22px] font-bold">
          Share your result
        </h1>
      </div>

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

      <section aria-labelledby="text-version" className="flex flex-col gap-1.5">
        <h2
          id="text-version"
          className="text-xs font-semibold tracking-[0.08em] text-muted uppercase"
        >
          Text version (no spoilers)
        </h2>
        <pre className="rounded-[10px] border border-dashed border-dash bg-surface p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
          {TEXT_VERSION}
        </pre>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <Button type="button" aria-disabled="true">
          Copy text
        </Button>
        <Button type="button" variant="outline" aria-disabled="true">
          Save image
        </Button>
      </div>
      <p className="text-center text-xs text-muted">
        [PLACEHOLDER] Sharing arrives with M3. After the daily reset: share
        &ldquo;yesterday&apos;s best AI fail&rdquo;.
      </p>
    </main>
  );
}
