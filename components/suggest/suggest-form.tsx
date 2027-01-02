"use client";

import { Send } from "lucide-react";
import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";

import { suggestPuzzle } from "@/app/suggest/actions";
import {
  ErrorText,
  ErrorSummary,
  Field,
  Honeypot,
  INPUT_CLASS,
  SelectField,
} from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import {
  INITIAL_SUGGEST_STATE,
  type SuggestState,
} from "@/lib/api/suggest-state";
import { SUGGEST_LIMITS, type SuggestionField } from "@/lib/contracts/suggest";
import { SUGGESTION_KIND_LABELS, SUGGESTION_KINDS } from "@/lib/game";

const INPUT = INPUT_CLASS;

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
      <div className="flex flex-col items-start gap-4 rounded-panel border border-line bg-raised p-4 sm:p-6">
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
    "aria-describedby": `${id}-${name}-hint ${id}-${name}-count ${id}-${name}-error`,
  });

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="flex min-w-0 flex-col gap-6 rounded-panel border border-line bg-raised p-4 sm:p-6"
    >
      <div
        ref={summary}
        tabIndex={-1}
        role="alert"
        aria-live="assertive"
        className="empty:hidden"
      >
        {shown.status === "error" && shown.message ? (
          <ErrorSummary message={shown.message} />
        ) : null}
      </div>

      <Field
        label="What kind of puzzle is it?"
        name="kind"
        hint=""
        error={errors.kind}
        id={id}
      >
        <SelectField {...field("kind")} defaultValue="">
          <option value="" disabled>
            Choose one
          </option>
          {SUGGESTION_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {SUGGESTION_KIND_LABELS[kind]}
            </option>
          ))}
        </SelectField>
      </Field>

      <Field
        label="The puzzle"
        name="prompt"
        hint={`What the player reads. Up to ${SUGGEST_LIMITS.prompt} characters.`}
        error={errors.prompt}
        id={id}
        limit={SUGGEST_LIMITS.prompt}
      >
        <textarea
          {...field("prompt")}
          placeholder="Write the puzzle clearly, in plain language"
          rows={4}
          maxLength={SUGGEST_LIMITS.prompt}
          className={INPUT}
        />
      </Field>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-small font-semibold">
          Three options, and which one is right
        </legend>
        {OPTIONS.map((key) => {
          const name = `option${key}` as const;
          return (
            <div
              key={key}
              className="flex flex-col gap-1 rounded-card border border-line bg-sunken p-3"
            >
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
              <label className="flex min-h-11 items-center gap-2.5 self-start pr-2 text-small">
                <input
                  type="radio"
                  name="answer"
                  value={key}
                  className="size-5 accent-accent"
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
        limit={SUGGEST_LIMITS.explanation}
      >
        <textarea
          {...field("explanation")}
          rows={2}
          maxLength={SUGGEST_LIMITS.explanation}
          className={INPUT}
        />
      </Field>

      <div className="grid gap-6 sm:grid-cols-2 sm:items-end sm:gap-4">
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
      </div>

      <Honeypot />

      <div className="flex flex-col gap-1">
        <label className="flex min-h-11 items-start gap-3">
          <input
            {...field("rights")}
            type="checkbox"
            value="yes"
            className="mt-0.5 size-5 shrink-0 accent-accent"
          />
          <span className="text-small">
            This is my own idea, or I&apos;ve said where it&apos;s from, and
            WitCheck may adapt and publish it.
          </span>
        </label>
        <p id={`${id}-rights-hint`} className="sr-only">
          Required.
        </p>
        <ErrorText id={`${id}-rights-error`} message={errors.rights} />
      </div>

      <div className="border-t border-line pt-4">
        <Button type="submit" size="lg" disabled={pending}>
          <Send aria-hidden size={18} />
          {pending ? "Sending…" : "Send my puzzle"}
        </Button>
      </div>
    </form>
  );
}
