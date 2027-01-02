import type { Metadata } from "next";
import { Suspense } from "react";

import { FeedbackForm } from "@/components/feedback/feedback-form";
import { PageIntro, PageShell } from "@/components/site/page-shell";
import { StreakSlot } from "@/components/site/streak-slot";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  alternates: { canonical: "/feedback" },
  title: "Feedback",
  description: "Report a bug or tell us what you think of WitCheck.",
};

export default function FeedbackPage() {
  return (
    <PageShell current="/feedback" trailing={<StreakSlot />}>
      <PageIntro title="Feedback">
        Found a bug, think a puzzle&apos;s answer is wrong, or have an idea?
        Tell us. A puzzle that two people could argue about shouldn&apos;t be in
        the game, so reports like that matter most.
      </PageIntro>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-7">
          {/* The form reads the link's context on the client. */}
          <Suspense fallback={<p className="text-muted">Loading the form…</p>}>
            <FeedbackForm />
          </Suspense>
        </div>
        <Card
          aria-labelledby="what-we-keep"
          className="lg:sticky lg:top-[84px] lg:col-span-5"
        >
          <div className="flex flex-col gap-2">
            <p className="eyebrow text-accent">What we keep</p>
            <h2 id="what-we-keep" className="font-display text-h2 font-bold">
              Anonymous by default
            </h2>
          </div>
          <p className="text-small text-muted">
            We keep your message, the page and puzzle it&apos;s about, and your
            anonymous player ID; your browser type only if you tick the box; and
            a scrambled (hashed) form of your IP address for up to two days to
            stop spam. No email or account, so we can&apos;t reply.
          </p>
        </Card>
      </div>
    </PageShell>
  );
}
