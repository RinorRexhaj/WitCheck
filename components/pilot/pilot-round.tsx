"use client";

import { useRouter } from "next/navigation";

import { ChoiceForm, type ChoiceOption } from "@/components/game/choice-form";

type PilotRoundProps = {
  sessionId: string;
  puzzleId: string;
  options: ChoiceOption[];
  /** Shell games enable the answers only after the animation has played. */
  waitForAnimation: boolean;
};

/**
 * Answer one pilot puzzle. The time from showing the puzzle to locking in is
 * sent with the answer. Whether it was right is not shown.
 */
export function PilotRound({
  sessionId,
  puzzleId,
  options,
  waitForAnimation,
}: PilotRoundProps) {
  const router = useRouter();

  async function lockIn(choice: string, ms: number): Promise<string | null> {
    try {
      const response = await fetch("/api/pilot/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session: sessionId,
          puzzle: puzzleId,
          choice,
          ms,
        }),
      });
      if (!response.ok && response.status !== 409) {
        return response.status === 429
          ? "Too fast. Wait a moment and try again."
          : "Could not save your answer. Try again.";
      }
      router.refresh();
      return null;
    } catch {
      return "Could not save your answer. Check your connection and try again.";
    }
  }

  return (
    <ChoiceForm
      name={`pilot-${puzzleId}`}
      options={options}
      waitForAnimation={waitForAnimation}
      onLockIn={lockIn}
    />
  );
}
