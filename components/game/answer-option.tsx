import type * as React from "react";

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
};

/**
 * One answer: key badge + label, backed by a real radio input so it works
 * with the keyboard and screen readers. Selected = accent border + soft fill.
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
}: AnswerOptionProps) {
  return (
    <label className="flex min-h-[50px] cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-line bg-surface px-3.5 text-[15px] has-checked:border-[2.5px] has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent has-disabled:cursor-not-allowed has-disabled:opacity-60 lg:min-h-14 lg:gap-3.5 lg:px-4 lg:text-base">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onSelect(value)}
        disabled={disabled}
        className="sr-only"
      />
      <span
        aria-hidden
        className="flex size-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-line text-[13px] font-semibold lg:size-[30px]"
      >
        {shortcut}
      </span>
      <span className="flex flex-wrap items-center gap-3 py-2">
        <span>{label}</span>
        {preview}
      </span>
    </label>
  );
}
