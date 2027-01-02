"use client";

import { AlertCircle, ChevronDown } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";

import { HONEYPOT_FIELD } from "@/lib/api/form-state";

/** Text inputs on player forms: a visible border (WCAG 1.4.11), thicker when invalid. */
export const INPUT_CLASS =
  "w-full rounded-card border border-control bg-field px-3.5 py-2.5 text-body text-ink placeholder:text-muted aria-[invalid=true]:border-2 aria-[invalid=true]:border-danger";

/**
 * A labelled field with an optional hint and its error, wired by ID. With a
 * `limit` it counts the characters as you type: read out with the field, but
 * not a live region, which would speak on every key.
 */
export function Field({
  label,
  name,
  hint,
  error,
  id,
  limit,
  className = "",
  children,
}: {
  label: string;
  name: string;
  hint: string;
  error: string | undefined;
  id: string;
  limit?: number;
  className?: string;
  children: ReactNode;
}) {
  const [length, setLength] = useState(0);
  return (
    <div
      className={`flex min-w-0 flex-col gap-1.5 ${className}`}
      onInput={(event) =>
        setLength((event.target as HTMLInputElement).value.length)
      }
    >
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={`${id}-${name}`} className="text-small font-semibold">
          {label}
        </label>
        {limit ? (
          <span
            id={`${id}-${name}-count`}
            className={`shrink-0 font-mono text-eyebrow font-semibold tabular-nums ${length >= limit ? "text-danger" : "text-muted"}`}
          >
            {length} / {limit}
            <span className="sr-only"> characters used</span>
          </span>
        ) : null}
      </div>
      <p
        id={`${id}-${name}-hint`}
        className="text-small text-muted empty:hidden"
      >
        {hint}
      </p>
      {children}
      <ErrorText id={`${id}-${name}-error`} message={error} />
    </div>
  );
}

/** A field's error, in words (never colour alone: rule 7). */
export function ErrorText({ id, message }: { id: string; message?: string }) {
  return (
    <p id={id} className="text-small font-semibold text-danger empty:hidden">
      {message ? `Needs a look: ${message}` : ""}
    </p>
  );
}

/** The field bots fill in; hidden from people and screen readers. */
export function Honeypot() {
  return (
    <div
      aria-hidden
      className="absolute -left-[9999px] h-px w-px overflow-hidden"
    >
      <label>
        Website
        <input
          type="text"
          name={HONEYPOT_FIELD}
          tabIndex={-1}
          autoComplete="off"
        />
      </label>
    </div>
  );
}

/** Props wiring an input to its label, hint and error. */
export function fieldProps(
  id: string,
  name: string,
  error: string | undefined,
) {
  return {
    id: `${id}-${name}`,
    name,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": `${id}-${name}-hint ${id}-${name}-count ${id}-${name}-error`,
  } as const;
}

/** A native select with the same look as the other fields. */
export function SelectField({ children, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        {...props}
        className={`${INPUT_CLASS} min-h-11 appearance-none pr-11`}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        size={20}
        className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-muted"
      />
    </div>
  );
}

/** What needs fixing, above the form; it takes focus after a failed send. */
export function ErrorSummary({ message }: { message: string }) {
  return (
    <p className="flex items-start gap-2.5 rounded-card border border-danger bg-surface p-3 text-small font-semibold">
      <AlertCircle
        aria-hidden
        size={18}
        className="mt-px shrink-0 text-danger"
      />
      {message}
    </p>
  );
}
