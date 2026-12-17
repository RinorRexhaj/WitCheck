import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RotationDays } from "@/components/dev/rotation-days";
import { ROUND_LABELS, type RoundType } from "@/lib/game";
import { visualKind, type Rotation } from "@/lib/rotation";
import rotationFile from "@/puzzles/rotation.json";

// Dev-only preview of the planned days. It names coming puzzles (CLAUDE.md
// rule 1), so it 404s in every non-development build.
export const metadata: Metadata = {
  title: "Rotation (dev)",
  robots: { index: false, follow: false },
};

const rotation: Rotation = rotationFile;
const CLASSIC: Record<string, RoundType> = {
  physics: "physics",
  altered: "altered_classic",
  shell: "shell_game",
  grid: "grid_rule",
};
const nameOf = (slug: string) =>
  slug.startsWith("visual-")
    ? visualKind(slug).replaceAll("-", " ")
    : ROUND_LABELS[CLASSIC[slug.split("-")[0]!]!];

export default function RotationPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-8 pb-16"
    >
      <header className="flex flex-col gap-2">
        <p className="text-eyebrow font-semibold tracking-wide text-muted uppercase">
          Development only
        </p>
        <h1 className="font-display text-h2 leading-tight font-bold">
          {rotation.days.length} planned days
        </h1>
        <p className="text-body text-muted">
          Play any day. Your results and choices stay in this browser.
        </p>
      </header>
      <RotationDays
        days={rotation.days.map((d) => ({
          day: d.day,
          kinds: d.rounds.map(nameOf),
        }))}
      />
    </main>
  );
}
