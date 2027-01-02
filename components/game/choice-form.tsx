"use client";

import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

import { AnswerOption, type OptionMark } from "./answer-option";
import { SHELL_DONE_EVENT } from "./events";

export type ChoiceOption = { key: string; label: string; preview?: ReactNode };

/**
 * Why a lock-in failed, and the way out: try again, go to today's boss
 * (the day has closed), or wait a few seconds (rate limited).
 */
export type LockInError = {
  message: string;
  kind: "retry" | "day_closed" | "rate_limited";
  /** For rate_limited: seconds until another try is allowed. */
  retryAfter?: number;
};

type ChoiceFormProps = {
  /** Radio group name, unique per puzzle. */
  name: string;
  options: ChoiceOption[];
  /** Shell games enable the answers only after the animation has played. */
  waitForAnimation: boolean;
  /**
   * Called on lock-in with the choice and the ms since the puzzle was shown.
   * Resolves to an error to show, or null when the answer was taken.
   */
  onLockIn: (
    choice: string,
    ms: number,
  ) => Promise<LockInError | string | null>;
  /**
   * Once the server has graded the round: the options stay on screen, marked
   * in place (right answer, your pick), and the Lock in button goes away.
   * Only ever filled from the submit response (rule 1).
   */
  reveal?: { choice: string; correctAnswer: string } | null;
  /** Words on the button while the answer is being checked. */
  checkingLabel?: string;
};

function markFor(
  key: string,
  reveal: { choice: string; correctAnswer: string },
): OptionMark {
  if (key === reveal.correctAnswer) return "correct";
  if (key === reveal.choice) return "wrong";
  return "dim";
}

/**
 * Answer one puzzle: click, arrows or 1–3 to choose, Enter or the button to
 * lock in. Shared by the daily game and the pilot playtest.
 */
export function ChoiceForm({
  name,
  options,
  waitForAnimation,
  onLockIn,
  reveal = null,
  checkingLabel = "Saving…",
}: ChoiceFormProps) {
  const [choice, setChoice] = useState<string | null>(null);
  const [ready, setReady] = useState(!waitForAnimation);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<LockInError | null>(null);
  /** Rate limited: seconds before lock-in works again. */
  const [waitLeft, setWaitLeft] = useState(0);

  useEffect(() => {
    if (waitLeft <= 0) return;
    const id = window.setTimeout(() => setWaitLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [waitLeft]);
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
      if (
        reveal ||
        !ready ||
        sending ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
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
  }, [options, choice, ready, sending, reveal]);

  async function submit() {
    if (!choice || !ready || sending || waitLeft > 0) return;
    setSending(true);
    setError(null);
    const failure = await onLockIn(
      choice,
      Math.round(performance.now() - shownAt.current),
    );
    if (failure !== null) {
      const problem: LockInError =
        typeof failure === "string"
          ? { message: failure, kind: "retry" }
          : failure;
      setError(problem);
      if (problem.kind === "rate_limited")
        setWaitLeft(Math.max(1, problem.retryAfter ?? 5));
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
      <fieldset
        className={
          // Picture options (grids) sit three across, so they can be
          // compared with the test grid without scrolling.
          options.every((o) => o.preview)
            ? "grid grid-cols-3 gap-2"
            : "flex flex-col gap-2"
        }
        disabled={!ready || sending || reveal !== null}
      >
        <legend className="sr-only">
          {reveal
            ? "Your answer and the correct answer"
            : `Choose an answer (keys 1 to ${options.length})`}
        </legend>
        {options.map((option, index) => (
          <AnswerOption
            key={option.key}
            name={name}
            value={option.key}
            shortcut={String(index + 1)}
            label={option.label}
            preview={option.preview}
            checked={choice === option.key}
            onSelect={setChoice}
            disabled={!ready || sending || reveal !== null}
            mark={reveal ? markFor(option.key, reveal) : undefined}
          />
        ))}
      </fieldset>
      {reveal ? null : (
        <>
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-card border border-danger bg-surface p-3 text-small text-ink"
            >
              <AlertCircle
                aria-hidden
                size={18}
                className="mt-0.5 shrink-0 text-danger"
              />
              <div className="flex flex-1 flex-col gap-2">
                {/* Static text only: a ticking countdown inside an alert would
                    be re-announced every second. The wait shows on the button. */}
                <p>{error.message}</p>
                {error.kind === "retry" ? (
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    className="self-start"
                  >
                    Retry
                  </Button>
                ) : error.kind === "day_closed" ? (
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="self-start"
                  >
                    <Link href="/">Go to today&apos;s boss</Link>
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
          <Button
            type="submit"
            size="xl"
            variant={choice && ready ? "default" : "outline"}
            aria-disabled={!choice || !ready || sending || waitLeft > 0}
            className="relative overflow-hidden"
          >
            {sending ? (
              // The lock-in beat: the button fills while the answer is checked.
              <span
                aria-hidden
                className="absolute inset-0 origin-left animate-fill bg-btn-fg/25"
              />
            ) : null}
            <span className="relative">
              {sending
                ? checkingLabel
                : waitLeft > 0
                  ? `Try again in ${waitLeft} s`
                  : "Lock in answer"}
            </span>
          </Button>
          <p
            role="status"
            className="min-h-5 text-center text-small text-muted empty:hidden"
          >
            {!ready ? "Answers unlock when the cups stop moving." : ""}
          </p>
          {ready ? (
            // Only where there is likely to be a keyboard.
            <p className="text-center text-eyebrow font-semibold text-muted pointer-coarse:hidden">
              Press 1–{options.length} to pick, Enter to lock in
            </p>
          ) : null}
        </>
      )}
    </form>
  );
}
