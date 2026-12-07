"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { AnswerOption } from "@/components/game/answer-option";

import { SHELL_DONE_EVENT } from "./shell-game";

type PilotRoundProps = {
  sessionId: string;
  puzzleId: string;
  options: { key: string; label: string; preview?: ReactNode }[];
  /** Shell games enable the answers only after the animation has played. */
  waitForAnimation: boolean;
};

/**
 * Answer one pilot puzzle: click, arrows or 1–3 to choose, Enter or the
 * button to lock in. The time from showing the puzzle to locking in is sent
 * with the answer. Whether it was right is not shown.
 */
export function PilotRound({
  sessionId,
  puzzleId,
  options,
  waitForAnimation,
}: PilotRoundProps) {
  const router = useRouter();
  const [choice, setChoice] = useState<string | null>(null);
  const [ready, setReady] = useState(!waitForAnimation);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shownAt = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    shownAt.current = performance.now();
    if (!waitForAnimation) return;
    const onDone = () => setReady(true);
    window.addEventListener(SHELL_DONE_EVENT, onDone);
    return () => window.removeEventListener(SHELL_DONE_EVENT, onDone);
  }, [waitForAnimation]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!ready || sending || event.altKey || event.ctrlKey || event.metaKey)
        return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "a, textarea, input:not([type=radio]), button:not([type=submit])",
        )
      )
        return;
      const option = options[Number(event.key) - 1];
      if (option) {
        event.preventDefault();
        setChoice(option.key);
      } else if (event.key === "Enter" && choice) {
        event.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [options, choice, ready, sending]);

  async function submit() {
    if (!choice || !ready || sending) return;
    setSending(true);
    setError(null);
    try {
      const response = await fetch("/api/pilot/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session: sessionId,
          puzzle: puzzleId,
          choice,
          ms: Math.round(performance.now() - shownAt.current),
        }),
      });
      if (!response.ok && response.status !== 409) {
        setError(
          response.status === 429
            ? "Too fast. Wait a moment and try again."
            : "Could not save your answer. Try again.",
        );
        setSending(false);
        return;
      }
      router.refresh();
    } catch {
      setError(
        "Could not save your answer. Check your connection and try again.",
      );
      setSending(false);
    }
  }

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <fieldset className="flex flex-col gap-2.5" disabled={!ready || sending}>
        <legend className="sr-only">
          Choose an answer (keys 1 to {options.length})
        </legend>
        {options.map((option, index) => (
          <AnswerOption
            key={option.key}
            name={`pilot-${puzzleId}`}
            value={option.key}
            shortcut={String(index + 1)}
            label={option.label}
            preview={option.preview}
            checked={choice === option.key}
            onSelect={setChoice}
            disabled={!ready || sending}
          />
        ))}
      </fieldset>
      <button
        type="submit"
        aria-disabled={!choice || !ready || sending}
        className="flex h-14 items-center justify-center rounded-[14px] bg-btn text-base font-semibold text-btn-fg aria-disabled:opacity-60"
      >
        {sending ? "Saving…" : "Lock in answer"}
      </button>
      <p role="status" className="min-h-5 text-[13px] text-muted">
        {error ?? (!ready ? "Answers unlock when the cups stop moving." : "")}
      </p>
    </form>
  );
}
