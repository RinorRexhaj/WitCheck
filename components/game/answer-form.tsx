"use client";

import { useEffect, useRef, useState } from "react";

import type { PublicOption } from "@/lib/contracts/daily";

import { AnswerOption } from "./answer-option";

type AnswerFormProps = {
  round: number;
  options: PublicOption[];
};

/**
 * Pick an answer with a click, the arrow keys, or 1–3; Enter locks it in.
 * Submitting to /api/submit is wired up in M2; for now locking in only
 * confirms the choice on screen.
 */
export function AnswerForm({ round, options }: AnswerFormProps) {
  const [choice, setChoice] = useState<string | null>(null);
  const [locked, setLocked] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "a, button:not([type=submit]), textarea, input:not([type=radio])",
        )
      )
        return;
      const index = Number(event.key) - 1;
      const option = Number.isInteger(index) ? options[index] : undefined;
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
  }, [options, choice]);

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (choice) setLocked(choice);
      }}
    >
      <fieldset className="flex flex-col gap-2.5">
        <legend className="sr-only">
          Choose an answer (keys 1 to {options.length})
        </legend>
        {options.map((option, index) => (
          <AnswerOption
            key={option.key}
            name={`round-${round}`}
            value={option.key}
            shortcut={String(index + 1)}
            label={option.label}
            checked={choice === option.key}
            onSelect={setChoice}
          />
        ))}
      </fieldset>
      <button
        type="submit"
        aria-disabled={!choice}
        className="flex h-14 items-center justify-center rounded-[14px] bg-btn text-base font-semibold text-btn-fg aria-disabled:opacity-60"
      >
        Lock in answer<span className="hidden lg:inline">&nbsp;· Enter</span>
      </button>
      <p role="status" className="min-h-5 text-[13px] text-muted">
        {locked
          ? `Locked in. [PLACEHOLDER] Grading arrives with the playable game (M2).`
          : ""}
      </p>
    </form>
  );
}
