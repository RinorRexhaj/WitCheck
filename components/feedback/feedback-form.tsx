"use client";

import { Send } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";

import { sendFeedback } from "@/app/feedback/actions";
import {
  ErrorText,
  ErrorSummary,
  Field,
  Honeypot,
  INPUT_CLASS,
  SelectField,
  fieldProps,
} from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import {
  INITIAL_FEEDBACK_STATE,
  type FeedbackState,
} from "@/lib/api/feedback-state";
import { FEEDBACK_LIMITS } from "@/lib/contracts/feedback";
import {
  FEEDBACK_KIND_LABELS,
  FEEDBACK_KINDS,
  ROUNDS_PER_DAY,
  type FeedbackKind,
} from "@/lib/game";
import { formatDbDay } from "@/lib/time";

/** Context from the link that opened the form, kept only when well-formed. */
function contextFrom(params: URLSearchParams) {
  const kind = params.get("kind");
  const from = params.get("from") ?? "";
  const day = params.get("day") ?? "";
  const round = Number(params.get("round"));
  return {
    kind: (FEEDBACK_KINDS as readonly string[]).includes(kind ?? "")
      ? (kind as FeedbackKind)
      : null,
    page:
      /^\/[\w\-/.?=&%]*$/.test(from) && from.length <= FEEDBACK_LIMITS.page
        ? from
        : "",
    day: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "",
    round:
      Number.isInteger(round) && round >= 1 && round <= ROUNDS_PER_DAY
        ? String(round)
        : "",
  };
}

/**
 * The feedback form. Submitted by hand (not the form `action` prop), so a
 * rejected submission keeps what the player typed. The page, day and round
 * come from the link that opened it and are shown before sending.
 */
export function FeedbackForm() {
  const context = contextFrom(useSearchParams());
  const [state, send] = useActionState<FeedbackState, FormData>(
    sendFeedback,
    INITIAL_FEEDBACK_STATE,
  );
  const [pending, startSending] = useTransition();
  // "Send more" hides the last result without sending anything.
  const [dismissed, setDismissed] = useState<FeedbackState | null>(null);
  const shown = state === dismissed ? INITIAL_FEEDBACK_STATE : state;
  const summary = useRef<HTMLDivElement>(null);
  const id = useId();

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
          Send more feedback
        </Button>
      </div>
    );

  const errors = shown.fieldErrors;
  const aboutRound = context.day && context.round;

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
        label="What is it about?"
        name="kind"
        hint=""
        error={errors.kind}
        id={id}
      >
        <SelectField
          {...fieldProps(id, "kind", errors.kind)}
          defaultValue={context.kind ?? ""}
        >
          <option value="" disabled>
            Choose one
          </option>
          {FEEDBACK_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {FEEDBACK_KIND_LABELS[kind]}
            </option>
          ))}
        </SelectField>
      </Field>
      <p className="-mt-4 text-small text-muted">
        Got a puzzle of your own?{" "}
        <Link
          href="/suggest"
          className="font-semibold text-accent underline underline-offset-4"
        >
          Suggest it here
        </Link>
        .
      </p>

      <Field
        label="Your message"
        name="message"
        hint={`What happened, or what you think. Up to ${FEEDBACK_LIMITS.message.toLocaleString("en-US")} characters.`}
        error={errors.message}
        id={id}
        limit={FEEDBACK_LIMITS.message}
      >
        <textarea
          {...fieldProps(id, "message", errors.message)}
          rows={6}
          maxLength={FEEDBACK_LIMITS.message}
          placeholder="Share details, the puzzle number, or what you expected"
          className={INPUT_CLASS}
        />
      </Field>

      {context.page || aboutRound ? (
        <div className="rounded-card border border-line bg-sunken p-3 text-small">
          <p className="font-semibold">Sent along with your message</p>
          <ul className="mt-1 list-disc pl-5 text-muted">
            {context.page ? (
              <li>The page you came from: {context.page}</li>
            ) : null}
            {aboutRound ? (
              <li>
                The puzzle: {formatDbDay(context.day)}, round {context.round}
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
      <input type="hidden" name="page" value={context.page} />
      <input type="hidden" name="day" value={context.day} />
      <input type="hidden" name="round" value={context.round} />

      <div className="flex flex-col gap-1">
        <label className="flex min-h-11 items-start gap-3">
          <input
            type="checkbox"
            name="device"
            value="yes"
            className="mt-0.5 size-5 shrink-0 accent-accent"
            aria-describedby={`${id}-device-hint`}
          />
          <span className="text-small">Include my browser and device type</span>
        </label>
        <p id={`${id}-device-hint`} className="text-small text-muted">
          Helps us fix bugs. Off unless you tick it.
        </p>
        <ErrorText id={`${id}-device-error`} message={errors.device} />
      </div>

      <Honeypot />

      <div className="border-t border-line pt-4">
        <Button type="submit" size="lg" disabled={pending}>
          <Send aria-hidden size={18} />
          {pending ? "Sending…" : "Send feedback"}
        </Button>
      </div>
    </form>
  );
}
