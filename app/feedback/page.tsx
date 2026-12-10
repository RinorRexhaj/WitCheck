import type { Metadata } from "next";
import { Suspense } from "react";

import { FeedbackForm } from "@/components/feedback/feedback-form";
import { SiteHeader } from "@/components/site/site-header";

export const metadata: Metadata = {
  alternates: { canonical: "/feedback" },
  title: "Feedback",
  description: "Report a bug or tell us what you think of WitCheck.",
};

export default function FeedbackPage() {
  return (
    <>
      <SiteHeader current="/feedback" />
      <main
        id="main"
        className="mx-auto flex w-full max-w-xl flex-col gap-8 px-5 pt-6 pb-12 lg:pt-10"
      >
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-h2 font-bold lg:text-4xl">
            Feedback
          </h1>
          <p className="text-muted">
            Found a bug, think a puzzle&apos;s answer is wrong, or have an idea?
            Tell us. A puzzle that two people could argue about shouldn&apos;t
            be in the game, so reports like that matter most.
          </p>
        </div>

        {/* The form reads the link's context on the client. */}
        <Suspense fallback={<p className="text-muted">Loading the form…</p>}>
          <FeedbackForm />
        </Suspense>

        <p className="text-small text-muted">
          We keep your message, the page and puzzle it&apos;s about, and your
          anonymous player ID; your browser type only if you tick the box; and a
          scrambled (hashed) form of your IP address for up to two days to stop
          spam. No email or account, so we can&apos;t reply.
        </p>
      </main>
    </>
  );
}
