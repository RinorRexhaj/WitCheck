import "server-only";

import type { z } from "zod";

import type { Database } from "@/db/types";
import type { RateLimiter } from "@/lib/rate-limit";

import { HONEYPOT_FIELD } from "./form-state";

const DAY_MS = 24 * 60 * 60 * 1000;

/** What a player form's handler needs: the request's player, IP and limiter. */
export type FormDeps = {
  db: Database;
  playerId: string | null;
  /** Hashed IP bucket, or null without a trusted proxy. */
  ipHash: string | null;
  limiter: RateLimiter;
  now: number;
};

/** A filled honeypot: answer as if sent, and store nothing. */
export function honeypotFilled(form: FormData): boolean {
  return String(form.get(HONEYPOT_FIELD) ?? "") !== "";
}

/** The named fields as plain strings (a missing field is ""). */
export function readFields<Field extends string>(
  form: FormData,
  fields: readonly Field[],
): Record<Field, string> {
  return Object.fromEntries(
    fields.map((field) => [field, String(form.get(field) ?? "")]),
  ) as Record<Field, string>;
}

/** The first message per field, for showing next to that field. */
export function fieldErrorsOf<Field extends string>(
  error: z.ZodError,
): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0] as Field;
    errors[field] ??= issue.message;
  }
  return errors;
}

/**
 * Takes one of `perDay` daily slots for this IP bucket and this player. The
 * IP first, so a blocked IP writes no further limiter rows.
 */
export async function withinDailyLimit(
  deps: FormDeps,
  prefix: string,
  perDay: number,
): Promise<boolean> {
  const keys = [
    deps.ipHash && `${prefix}:ip:${deps.ipHash}`,
    `${prefix}:player:${deps.playerId}`,
  ].filter((key): key is string => Boolean(key));
  for (const key of keys) {
    const limit = await deps.limiter.consume(key, perDay, DAY_MS, deps.now);
    if (!limit.allowed) return false;
  }
  return true;
}
