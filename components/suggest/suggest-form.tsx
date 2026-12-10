"use client";

import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";

import { suggestPuzzle } from "@/app/suggest/actions";
import { Button } from "@/components/ui/button";
import {
  HONEYPOT_FIELD,
  INITIAL_SUGGEST_STATE,
  type SuggestState,
} from "@/lib/api/suggest-state";
import { SUGGEST_LIMITS, type SuggestionField } from "@/lib/contracts/suggest";
import { SUGGESTION_KIND_LABELS, SUGGESTION_KINDS } from "@/lib/game";

const INPUT =
  "w-full rounded-card border-[1.5px] border-muted bg-surface px-3 py-2.5 text-body text-ink aria-[invalid=true]:border-ink aria-[invalid=true]:border-2";

const OPTIONS = ["A", "B", "C"] as const;

/**
 * The suggestion form. Submitted by hand (not the form `action` prop), so a
 * rejected submission keeps what the player typed.
 */
export function SuggestForm() {
  const [state, send] = useActionState<SuggestState, FormData>(
    suggestPuzzle,
    INITIAL_SUGGEST_STATE,
  );
  const [pending, startSending] = useTransition();
  // "Suggest another" hides the last result without sending anything.
  const [dismissed, setDismissed] = useState<SuggestState | null>(null);
  const shown = state === dismissed ? INITIAL_SUGGEST_STATE : state;
  const summary = useRef<HTMLDivElement>(null);
  const id = useId();

  // Move focus to the error summary, so keyboard and screen-reader users
  // hear what needs fixing.
  useEffect(() => {
    if (shown.status === "error") summary.current?.focus();
  }, [shown]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startSending(() => send(data));
  }

  if (shown.status === "sent")
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="text-lead font-semibold">
          {shown.message}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => setDismissed(state)}
        >
          Suggest another
        </Button>
      </div>
    );

  const errors = shown.fieldErrors;
  const field = (name: SuggestionField) => ({
    id: `${id}-${name}`,
    name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": `${id}-${name}-hint ${id}-${name}-error`,
  });

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <div
        ref={summary}
        tabIndex={-1}
        role="alert"
        aria-live="assertive"
        className="empty:hidden"
      >
        {shown.status === "error" && shown.message ? (
          <p className="rounded-card border-[1.5px] border-ink p-3 font-semibold">
            {shown.message}
          </p>
        ) : null}
      </div>

      <Field
        label="What kind of puzzle is it?"
        name="kind"
        hint=""
        error={errors.kind}
        id={id}
      >
        <select
          {...field("kind")}
          defaultValue=""
          className={`${INPUT} min-h-11`}
        >
          <option value="" disabled>
            Choose one
          </option>
          {SUGGESTION_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {SUGGESTION_KIND_LABELS[kind]}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label="The puzzle"
        name="prompt"
        hint={`What the player reads. Up to ${SUGGEST_LIMITS.prompt} characters.`}
        error={errors.prompt}
        id={id}
      >
        <textarea
          {...field("prompt")}
          rows={4}
          maxLength={SUGGEST_LIMITS.prompt}
          className={INPUT}
        />
      </Field>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-semibold">
          Three options, and which one is right
        </legend>
        {OPTIONS.map((key) => {
          const name = `option${key}` as const;
          return (
            <div key={key} className="flex flex-col gap-1">
              <label
                htmlFor={`${id}-${name}`}
                className="text-small font-semibold"
              >
                Option {key}
              </label>
              <input
                {...field(name)}
                type="text"
                maxLength={SUGGEST_LIMITS.option}
                className={`${INPUT} min-h-11`}
              />
              <p id={`${id}-${name}-hint`} className="sr-only">
                Up to {SUGGEST_LIMITS.option} characters.
              </p>
              <ErrorText id={`${id}-${name}-error`} message={errors[name]} />
              <label className="flex min-h-11 items-center gap-2 text-small">
                <input
                  type="radio"
                  name="answer"
                  value={key}
                  className="size-5"
                  aria-describedby={`${id}-answer-error`}
                />
                Option {key} is the right answer
              </label>
            </div>
          );
        })}
        <ErrorText id={`${id}-answer-error`} message={errors.answer} />
      </fieldset>

      <Field
        label="Why is it right?"
        name="explanation"
        hint={`One line we can show after the reveal. Up to ${SUGGEST_LIMITS.explanation} characters.`}
        error={errors.explanation}
        id={id}
      >
        <textarea
          {...field("explanation")}
          rows={2}
          maxLength={SUGGEST_LIMITS.explanation}
          className={INPUT}
        />
      </Field>

      <Field
        label="Where is it from? (optional)"
        name="source"
        hint="“My own idea”, or a link or book it's based on."
        error={errors.source}
        id={id}
      >
        <input
          {...field("source")}
          type="text"
          maxLength={SUGGEST_LIMITS.source}
          className={`${INPUT} min-h-11`}
        />
      </Field>

      <Field
        label="Name for the credit (optional)"
        name="credit"
        hint="Shown as “Puzzle idea by …” if we use it. Leave it empty to stay anonymous."
        error={errors.credit}
        id={id}
      >
        <input
          {...field("credit")}
          type="text"
          maxLength={SUGGEST_LIMITS.credit}
          autoComplete="nickname"
          className={`${INPUT} min-h-11`}
        />
      </Field>

      {/* Bots fill every field; people never see this one. */}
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

      <div className="flex flex-col gap-1">
        <label className="flex min-h-11 items-start gap-3">
          <input
            {...field("rights")}
            type="checkbox"
            value="yes"
            className="mt-1 size-5 shrink-0"
          />
          <span>
            [CHECK WORDING] This is my own idea, or I&apos;ve said where
            it&apos;s from, and WitCheck may adapt and publish it.
          </span>
        </label>
        <p id={`${id}-rights-hint`} className="sr-only">
          Required.
        </p>
        <ErrorText id={`${id}-rights-error`} message={errors.rights} />
      </div>

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Sending…" : "Send my puzzle"}
      </Button>
    </form>
  );
}

function Field({
  label,
  name,
  hint,
  error,
  id,
  children,
}: {
  label: string;
  name: SuggestionField;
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
function ErrorText({ id, message }: { id: string; message?: string }) {
  return (
    <p id={id} className="text-small font-semibold text-ink empty:hidden">
      {message ? `Needs a look: ${message}` : ""}
    </p>
  );
}
