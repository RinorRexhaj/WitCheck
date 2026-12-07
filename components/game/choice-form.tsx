"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { AnswerOption } from "./answer-option";
import { SHELL_DONE_EVENT } from "./shell-game";

export type ChoiceOption = { key: string; label: string; preview?: ReactNode };

type ChoiceFormProps = {
  /** Radio group name, unique per puzzle. */
  name: string;
  options: ChoiceOption[];
  /** Shell games enable the answers only after the animation has played. */
  waitForAnimation: boolean;
  /**
   * Called on lock-in with the choice and the ms since the puzzle was shown.
   * Resolves to an error message to show, or null when the answer was taken.
   */
  onLockIn: (choice: string, ms: number) => Promise<string | null>;
};

/**
 * Answer one puzzle: click, arrows or 1–3 to choose, Enter or the button to
 * lock in. Shared by the daily game and the pilot playtest.
 */
export function ChoiceForm({
  name,
  options,
  waitForAnimation,
  onLockIn,
}: ChoiceFormProps) {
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
    const message = await onLockIn(
      choice,
      Math.round(performance.now() - shownAt.current),
    );
    if (message !== null) {
      setError(message);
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
            name={name}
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
