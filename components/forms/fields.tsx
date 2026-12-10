import type { ReactNode } from "react";

import { HONEYPOT_FIELD } from "@/lib/api/form-state";

/** Text inputs on player forms: a visible border (WCAG 1.4.11), thicker when invalid. */
export const INPUT_CLASS =
  "w-full rounded-card border-[1.5px] border-muted bg-surface px-3 py-2.5 text-body text-ink aria-[invalid=true]:border-ink aria-[invalid=true]:border-2";

/** A labelled field with an optional hint and its error, wired by ID. */
export function Field({
  label,
  name,
  hint,
  error,
  id,
  children,
}: {
  label: string;
  name: string;
  hint: string;
  error: string | undefined;
  id: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${id}-${name}`} className="font-semibold">
        {label}
      </label>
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
    <p id={id} className="text-small font-semibold text-ink empty:hidden">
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
    "aria-describedby": `${id}-${name}-hint ${id}-${name}-error`,
  } as const;
}
