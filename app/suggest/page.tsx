import { Ban, CircleCheck } from "lucide-react";
import type { Metadata } from "next";

import { PageIntro, PageShell } from "@/components/site/page-shell";
import { StreakSlot } from "@/components/site/streak-slot";
import { SuggestForm } from "@/components/suggest/suggest-form";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  alternates: { canonical: "/suggest" },
  title: "Stump the AI",
  description:
    "Stump the AI: send a puzzle idea you think would fool an AI model but not a person.",
};

const RULES: { rule: string; avoid?: boolean }[] = [
  { rule: "One clear answer that nobody could argue with." },
  {
    rule: "Something a person can see in about 30 seconds, without pen and paper.",
  },
  { rule: "No trivia, wordplay or riddles with a trick answer.", avoid: true },
  { rule: "Your own idea, or say where it comes from." },
];

export default function SuggestPage() {
  return (
    <PageShell current="/suggest" trailing={<StreakSlot />}>
      <PageIntro title="Stump the AI">
        Got a puzzle you think would fool an AI but not a person? Send it in. We
        read every idea; the best ones are reworded, tested on people and on the
        AI bosses, and become daily rounds.
      </PageIntro>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* First in reading order, so phones see it before the form; on
            desktop it stays in view beside the form. */}
        <Card
          aria-labelledby="what-works"
          className="lg:sticky lg:top-[84px] lg:order-last lg:col-span-5"
        >
          <div className="flex flex-col gap-2">
            <p className="eyebrow text-accent">Before you send</p>
            <h2 id="what-works" className="font-display text-h2 font-bold">
              What works
            </h2>
          </div>
          <ul className="flex flex-col gap-3 text-small">
            {RULES.map(({ rule, avoid }) => (
              <li key={rule} className="flex items-start gap-2.5">
                {avoid ? (
                  <Ban
                    aria-hidden
                    size={18}
                    className="mt-px shrink-0 text-muted"
                  />
                ) : (
                  <CircleCheck
                    aria-hidden
                    size={18}
                    className="mt-px shrink-0 text-accent"
                  />
                )}
                {rule}
              </li>
            ))}
          </ul>
          <p className="rounded-card border border-line bg-sunken p-4 text-small text-muted">
            <strong className="font-semibold text-ink">For example:</strong> a
            famous puzzle with one rule changed, so the well-known answer is now
            wrong. Or a picture you can describe in words, like gears in a row,
            a seesaw with weights, or water in connected tubes: we draw it.
          </p>
        </Card>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
          <SuggestForm />
          <p className="text-small text-muted">
            We keep what you send and your anonymous player ID, and a scrambled
            (hashed) form of your IP address for up to two days to stop spam. No
            email or account. If your idea is used and you&apos;ve played that
            day, your own game that day doesn&apos;t count toward the public
            Humans vs AI score, since you knew the answer.
          </p>
        </div>
      </div>
    </PageShell>
  );
}
