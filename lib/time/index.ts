/**
 * Puzzle-day helpers.
 *
 * "Today" is always the UTC calendar day, computed on the server
 * (CLAUDE.md rule 2). The daily reset is 00:00 UTC. Never derive a puzzle day
 * from the browser clock or from the server's local time zone: every helper
 * here uses UTC getters only, so the result is the same in any `TZ`.
 */

declare const puzzleDayBrand: unique symbol;

/** A UTC calendar day formatted `YYYY-MM-DD`. Create one with the helpers below. */
export type PuzzleDay = string & { readonly [puzzleDayBrand]: true };

export const DAY_MS = 86_400_000;

const PUZZLE_DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

function assertValidDate(date: Date): void {
  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Invalid date");
  }
}

/** The puzzle day (UTC calendar day) that contains `now`. */
export function puzzleDay(now: Date = new Date()): PuzzleDay {
  assertValidDate(now);
  return `${pad(now.getUTCFullYear(), 4)}-${pad(now.getUTCMonth() + 1, 2)}-${pad(
    now.getUTCDate(),
    2,
  )}` as PuzzleDay;
}

/**
 * Parses a `YYYY-MM-DD` string into a PuzzleDay. Returns `null` for anything
 * else, including impossible dates such as `2026-02-30`.
 */
export function parsePuzzleDay(value: string): PuzzleDay | null {
  const match = PUZZLE_DAY_PATTERN.exec(value);
  if (!match) return null;
  const [, year, month, day] = match.map(Number) as [
    number,
    number,
    number,
    number,
  ];
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCFullYear(year); // Date.UTC maps years 0–99 to 1900–1999
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return value as PuzzleDay;
}

export function isPuzzleDay(value: unknown): value is PuzzleDay {
  return typeof value === "string" && parsePuzzleDay(value) !== null;
}

/** 00:00:00.000 UTC at the start of `day`. */
export function startOfPuzzleDay(day: PuzzleDay): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

/** `day` shifted by `amount` whole days (negative goes back). */
export function addDays(day: PuzzleDay, amount: number): PuzzleDay {
  if (!Number.isInteger(amount)) {
    throw new RangeError("amount must be a whole number of days");
  }
  return puzzleDay(new Date(startOfPuzzleDay(day).getTime() + amount * DAY_MS));
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: PuzzleDay, to: PuzzleDay): number {
  return Math.round(
    (startOfPuzzleDay(to).getTime() - startOfPuzzleDay(from).getTime()) /
      DAY_MS,
  );
}

/** The next daily reset (00:00 UTC) strictly after `now`. */
export function nextResetAt(now: Date = new Date()): Date {
  return startOfPuzzleDay(addDays(puzzleDay(now), 1));
}

/** Milliseconds from `now` until the next daily reset. Always in (0, DAY_MS]. */
export function msUntilReset(now: Date = new Date()): number {
  return nextResetAt(now).getTime() - now.getTime();
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** A puzzle day for people, e.g. "Mon 7 Dec" (the UTC calendar day). */
export function formatDay(day: PuzzleDay): string {
  const date = startOfPuzzleDay(day);
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

/**
 * The date of a stored record, e.g. "7 Dec 2026" (UTC). With the year, unlike
 * a puzzle day: records such as model runs are read long afterwards.
 */
export function formatRecordDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/**
 * formatDay for a `date` read from the database, without a non-null
 * assertion: anything that isn't a YYYY-MM-DD day is shown as it is.
 */
export function formatDbDay(value: string): string {
  const day = parsePuzzleDay(value);
  return day ? formatDay(day) : value;
}
