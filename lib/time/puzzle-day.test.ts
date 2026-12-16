import { afterEach, describe, expect, it } from "vitest";

import {
  DAY_MS,
  addDays,
  formatDay,
  formatDbDay,
  formatRecordDate,
  daysBetween,
  isPuzzleDay,
  msUntilReset,
  nextResetAt,
  parsePuzzleDay,
  puzzleDay,
  startOfPuzzleDay,
  type PuzzleDay,
} from "./index";

const originalTz = process.env.TZ;

function withTimeZone<T>(timeZone: string, run: () => T): T {
  process.env.TZ = timeZone;
  try {
    return run();
  } finally {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  }
}

function day(value: string): PuzzleDay {
  const parsed = parsePuzzleDay(value);
  if (!parsed) throw new Error(`bad test fixture ${value}`);
  return parsed;
}

afterEach(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

describe("puzzleDay at the midnight boundary", () => {
  it("is still the old day one millisecond before 00:00 UTC", () => {
    expect(puzzleDay(new Date("2026-12-06T23:59:59.999Z"))).toBe("2026-12-06");
  });

  it("is the new day exactly at 00:00 UTC", () => {
    expect(puzzleDay(new Date("2026-12-07T00:00:00.000Z"))).toBe("2026-12-07");
  });

  it("rolls over the year", () => {
    expect(puzzleDay(new Date("2026-12-31T23:59:59.999Z"))).toBe("2026-12-31");
    expect(puzzleDay(new Date("2027-01-01T00:00:00.000Z"))).toBe("2027-01-01");
  });

  it("handles leap days", () => {
    expect(puzzleDay(new Date("2028-02-29T12:00:00.000Z"))).toBe("2028-02-29");
    expect(puzzleDay(new Date("2028-03-01T00:00:00.000Z"))).toBe("2028-03-01");
  });

  it("throws on an invalid date", () => {
    expect(() => puzzleDay(new Date("not a date"))).toThrow(RangeError);
  });
});

describe("puzzleDay ignores the server time zone", () => {
  // Each case is an instant where the local calendar day differs from the UTC
  // day, so a helper that used local getters would fail.
  const cases = [
    {
      tz: "Pacific/Kiritimati",
      instant: "2026-12-06T12:00:00.000Z",
      utcDay: "2026-12-06",
    }, // UTC+14: local 12-07
    {
      tz: "Pacific/Pago_Pago",
      instant: "2026-12-07T05:00:00.000Z",
      utcDay: "2026-12-07",
    }, // UTC−11: local 12-06
    {
      tz: "Asia/Kolkata",
      instant: "2026-12-06T20:00:00.000Z",
      utcDay: "2026-12-06",
    }, // UTC+5:30: local 12-07
    // America/Los_Angeles around both 2026 DST changes
    {
      tz: "America/Los_Angeles",
      instant: "2026-03-08T03:30:00.000Z",
      utcDay: "2026-03-08",
    }, // local 03-07, PST
    {
      tz: "America/Los_Angeles",
      instant: "2026-03-09T02:00:00.000Z",
      utcDay: "2026-03-09",
    }, // local 03-08, PDT
    {
      tz: "America/Los_Angeles",
      instant: "2026-11-01T06:30:00.000Z",
      utcDay: "2026-11-01",
    }, // local 10-31, PDT
    {
      tz: "America/Los_Angeles",
      instant: "2026-11-02T07:30:00.000Z",
      utcDay: "2026-11-02",
    }, // local 11-01, PST
  ] as const;

  for (const { tz, instant, utcDay } of cases) {
    it(`returns the UTC day in ${tz} at ${instant}`, () => {
      withTimeZone(tz, () => {
        const now = new Date(instant);
        // Sanity check: the time zone really is active and the local day differs.
        expect(now.getDate()).not.toBe(now.getUTCDate());
        expect(puzzleDay(now)).toBe(utcDay);
      });
    });
  }

  it("gives the same answer for one instant in every zone", () => {
    const instant = new Date("2026-12-06T23:30:00.000Z");
    const zones = [
      "UTC",
      "Pacific/Kiritimati",
      "Pacific/Pago_Pago",
      "Asia/Kolkata",
      "America/Los_Angeles",
    ];
    const days = zones.map((tz) => withTimeZone(tz, () => puzzleDay(instant)));
    expect(new Set(days)).toEqual(new Set(["2026-12-06"]));
  });

  it("computes the reset in UTC even when local midnight is elsewhere", () => {
    withTimeZone("Pacific/Kiritimati", () => {
      const now = new Date("2026-12-06T20:00:00.000Z");
      expect(nextResetAt(now).toISOString()).toBe("2026-12-07T00:00:00.000Z");
    });
  });
});

describe("parsePuzzleDay", () => {
  it("accepts real calendar days", () => {
    expect(parsePuzzleDay("2026-12-06")).toBe("2026-12-06");
    expect(parsePuzzleDay("2028-02-29")).toBe("2028-02-29");
  });

  it.each([
    "",
    "2026-12-6",
    "2026-1-01",
    "26-12-06",
    "2026-12-06T00:00:00Z",
    " 2026-12-06",
    "2026-02-30",
    "2027-02-29",
    "2026-13-01",
    "2026-00-10",
    "2026-12-32",
  ])("rejects %j", (value) => {
    expect(parsePuzzleDay(value)).toBeNull();
    expect(isPuzzleDay(value)).toBe(false);
  });

  it("rejects non-strings in the type guard", () => {
    expect(isPuzzleDay(20261206)).toBe(false);
    expect(isPuzzleDay(null)).toBe(false);
  });
});

describe("day arithmetic and the daily reset", () => {
  it("starts a day at 00:00 UTC", () => {
    expect(startOfPuzzleDay(day("2026-12-06")).toISOString()).toBe(
      "2026-12-06T00:00:00.000Z",
    );
  });

  it("adds and subtracts days across month, year and leap boundaries", () => {
    expect(addDays(day("2026-12-31"), 1)).toBe("2027-01-01");
    expect(addDays(day("2028-02-28"), 1)).toBe("2028-02-29");
    expect(addDays(day("2026-03-01"), -1)).toBe("2026-02-28");
    expect(() => addDays(day("2026-03-01"), 0.5)).toThrow(RangeError);
  });

  it("counts whole days between two puzzle days", () => {
    expect(daysBetween(day("2026-01-01"), day("2026-12-06"))).toBe(339);
    expect(daysBetween(day("2026-12-06"), day("2026-12-06"))).toBe(0);
    expect(daysBetween(day("2026-12-07"), day("2026-12-06"))).toBe(-1);
  });

  it("is one millisecond from the reset just before midnight", () => {
    const now = new Date("2026-12-06T23:59:59.999Z");
    expect(nextResetAt(now).toISOString()).toBe("2026-12-07T00:00:00.000Z");
    expect(msUntilReset(now)).toBe(1);
  });

  it("is a full day from the next reset exactly at midnight", () => {
    const now = new Date("2026-12-07T00:00:00.000Z");
    expect(nextResetAt(now).toISOString()).toBe("2026-12-08T00:00:00.000Z");
    expect(msUntilReset(now)).toBe(DAY_MS);
  });
});

describe("formatDay", () => {
  it("reads like a date, in UTC", () => {
    expect(formatDay(parsePuzzleDay("2026-12-07")!)).toBe("Mon 7 Dec");
    expect(formatDay(parsePuzzleDay("2027-01-01")!)).toBe("Fri 1 Jan");
  });
});

describe("formatDbDay", () => {
  it("formats database days and leaves anything else as it is", () => {
    expect(formatDbDay("2026-12-08")).toBe(
      formatDay(parsePuzzleDay("2026-12-08")!),
    );
    expect(formatDbDay("not a day")).toBe("not a day");
  });
});

describe("formatRecordDate", () => {
  it("gives the UTC date with its year", () => {
    expect(formatRecordDate("2026-12-07T23:30:00.000Z")).toBe("7 Dec 2026");
    expect(formatRecordDate("2026-12-07T23:30:00-02:00")).toBe("8 Dec 2026");
    expect(formatRecordDate("not a date")).toBe("not a date");
  });
});
