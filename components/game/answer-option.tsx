import { Check, X } from "lucide-react";
import type * as React from "react";

import { cn } from "@/lib/utils";

/** How an option is marked once the server has graded the round. */
export type OptionMark = "correct" | "wrong" | "dim";

type AnswerOptionProps = {
  name: string;
  /** The stored answer key, e.g. "A". */
  value: string;
  /** The keyboard shortcut shown in the badge, e.g. "1". */
  shortcut: string;
  label: string;
  checked: boolean;
  onSelect: (value: string) => void;
  /** Optional visual for the option, e.g. a candidate grid. */
  preview?: React.ReactNode;
  disabled?: boolean;
  /** After the reveal: the right answer, your wrong pick, or the rest. */
  mark?: OptionMark;
};

const MARK_TEXT: Record<Exclude<OptionMark, "dim">, string> = {
  correct: "Correct",
  wrong: "Your answer",
};

/**
 * One answer: key badge + label, backed by a real radio input so it works
 * with the keyboard and screen readers.
 * - Selected: accent border, an inset accent ring (no layout shift), a soft
 *   fill and a filled badge: shape as well as colour (rule 7).
 * - Revealed: the right answer gets an accent ring and a ✓, a wrong pick an
 *   ink ring and a ✕, both with words; the others go quiet.
 */
export function AnswerOption({
  name,
  value,
  shortcut,
  label,
  checked,
  onSelect,
  preview,
  disabled = false,
  mark,
}: AnswerOptionProps) {
  const marked = mark === "correct" || mark === "wrong";
  return (
    <label
      className={cn(
        "keycap cursor-pointer rounded-card bg-surface text-body has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
        preview
          ? "relative flex flex-col items-center gap-2 p-2"
          : "flex min-h-14 items-center gap-3 px-4",
        mark
          ? "pointer-events-none cursor-default"
          : "hover:bg-raised has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent-soft-fg has-checked:shadow-[inset_0_0_0_1px_var(--accent)] has-disabled:cursor-not-allowed has-disabled:opacity-60",
        mark === "correct" &&
          "border-accent shadow-[inset_0_0_0_1px_var(--accent)]",
        mark === "wrong" && "border-ink shadow-[inset_0_0_0_1px_var(--ink)]",
        mark === "dim" && "text-muted",
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onSelect(value)}
        disabled={disabled}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={[
          "flex size-8 shrink-0 items-center justify-center rounded-small border font-mono text-eyebrow font-semibold transition-colors duration-[90ms]",
          mark === "correct"
            ? "border-accent bg-accent text-btn-fg"
            : mark === "wrong"
              ? "border-ink bg-ink text-bg"
              : mark
                ? "border-line"
                : "border-control bg-field text-ink peer-checked:border-accent peer-checked:bg-accent peer-checked:text-btn-fg",
        ].join(" ")}
      >
        {mark === "correct" ? (
          <Check size={16} strokeWidth={3} />
        ) : mark === "wrong" ? (
          <X size={16} strokeWidth={3} />
        ) : (
          shortcut
        )}
      </span>
      <span
        className={
          preview
            ? "block w-full"
            : "flex min-w-0 flex-1 flex-wrap items-center gap-3 py-2"
        }
      >
        {/* A picture option (a grid) is its own label; the words stay for
            screen readers. */}
        <span className={preview ? "sr-only" : undefined}>{label}</span>
        {preview}
      </span>
      {marked ? (
        <span
          className={`shrink-0 text-eyebrow font-semibold ${preview ? "" : "ml-auto"}`}
        >
          {MARK_TEXT[mark]}
        </span>
      ) : null}
    </label>
  );
}
