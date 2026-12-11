import type { Metadata } from "next";

import { SiteHeader } from "@/components/site/site-header";
import { SuggestForm } from "@/components/suggest/suggest-form";

export const metadata: Metadata = {
  alternates: { canonical: "/suggest" },
  title: "Stump the AI",
  description:
    "Stump the AI: send a puzzle idea you think would fool an AI model but not a person.",
};

const RULES = [
  "One clear answer that nobody could argue with.",
  "Something a person can see in about 30 seconds, without pen and paper.",
  "No trivia, wordplay or riddles with a trick answer.",
  "Your own idea, or say where it comes from.",
];

export default function SuggestPage() {
  return (
    <>
      <SiteHeader current="/suggest" />
      <main
        id="main"
        className="mx-auto flex w-full max-w-xl flex-col gap-8 px-5 pt-6 pb-12 lg:pt-10"
      >
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-h2 font-bold lg:text-4xl">
            Stump the AI
          </h1>
          <p className="text-muted">
            Got a puzzle you think would fool an AI but not a person? Send it
            in. We read every idea; the best ones are reworded, tested on people
            and on the AI bosses, and become daily rounds.
          </p>
        </div>

        <section aria-labelledby="what-works" className="flex flex-col gap-3">
          <h2 id="what-works" className="font-display text-lead font-bold">
            What works
          </h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <p className="text-small text-muted">
            For example: a famous puzzle with one rule changed, so the
            well-known answer is now wrong. Or a picture you can describe in
            words, like gears in a row, a seesaw with weights, or water in
            connected tubes: we draw it.
          </p>
        </section>

        <SuggestForm />

        <p className="text-small text-muted">
          We keep what you send and your anonymous player ID, and a scrambled
          (hashed) form of your IP address for up to two days to stop spam. No
          email or account. If your idea is used and you&apos;ve played that
          day, your own game that day doesn&apos;t count toward the public
          Humans vs AI score, since you knew the answer.
        </p>
      </main>
    </>
  );
}
