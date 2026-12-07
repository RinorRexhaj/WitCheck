import { describe, expect, it } from "vitest";

import {
  MIN_BOT_RUNS,
  MIN_HUMAN_ANSWERS,
  median,
  predictTheBotCandidates,
  renderReport,
  summarize,
  wilson,
  type BotRow,
  type HumanRow,
} from "./pilot-report";

function humans(
  roundType: HumanRow["roundType"],
  correct: number,
  total: number,
): HumanRow[] {
  return Array.from({ length: total }, (_, i) => ({
    roundType,
    isCorrect: i < correct,
    ms: 10_000 + i,
  }));
}

function bots(
  roundType: BotRow["roundType"],
  label: string,
  tier: BotRow["tier"],
  correct: number,
  total: number,
  extra: Partial<BotRow> = {},
): BotRow[] {
  return Array.from({ length: total }, (_, i) => ({
    roundType,
    slug: `${roundType}-${i % 5}`,
    modelLabel: label,
    tier,
    parseStatus: "parsed" as const,
    isCorrect: i < correct,
    parsedAnswer: i < correct ? "A" : "B",
    ...extra,
  }));
}

describe("statistics", () => {
  it("wilson matches known values and handles edges", () => {
    const [low, high] = wilson(8, 10)!;
    expect(low).toBeCloseTo(0.49, 2);
    expect(high).toBeCloseTo(0.943, 2);
    expect(wilson(0, 0)).toBeNull();
    expect(wilson(0, 20)![0]).toBe(0);
    expect(wilson(20, 20)![1]).toBe(1);
  });

  it("median of odd and even lists", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe("summarize", () => {
  it("keeps a round type with a large human lead over flagships", () => {
    const [s] = summarize(
      humans("physics", 32, 40),
      [
        ...bots("physics", "opus", "flagship", 6, 30),
        ...bots("physics", "haiku", "lightweight", 3, 30),
      ],
      ["physics"],
    );
    expect(s!.humans).toMatchObject({ answers: 40, correct: 32 });
    expect(s!.gapPoints).toBeCloseTo(80 - 20);
    expect(s!.verdict).toBe("keep");
    expect(s!.models.map((m) => m.label)).toEqual(["haiku", "opus"]);
  });

  it("marks small gaps borderline or drop", () => {
    const borderline = summarize(
      humans("grid_rule", 28, 40),
      bots("grid_rule", "opus", "flagship", 16, 30),
      ["grid_rule"],
    );
    expect(borderline[0]!.verdict).toBe("borderline"); // 70% vs 53% → 17 pts
    const drop = summarize(
      humans("grid_rule", 28, 40),
      bots("grid_rule", "opus", "flagship", 20, 30),
      ["grid_rule"],
    );
    expect(drop[0]!.verdict).toBe("drop"); // 70% vs 67% → 3 pts
  });

  it("refuses to judge on thin data", () => {
    const [few] = summarize(
      humans("physics", 9, 10),
      bots("physics", "opus", "flagship", 0, 30),
      ["physics"],
    );
    expect(few!.verdict).toBe("not enough data");
    expect(MIN_HUMAN_ANSWERS).toBeGreaterThan(10);
    const [noBots] = summarize(humans("physics", 30, 40), [], ["physics"]);
    expect(noBots!.verdict).toBe("not enough data");
    expect(MIN_BOT_RUNS).toBeGreaterThan(0);
  });

  it("never counts unparseable replies or refusals as wrong", () => {
    const rows = [
      ...bots("physics", "opus", "flagship", 10, 20),
      ...bots("physics", "opus", "flagship", 0, 5, {
        parseStatus: "unparseable",
        isCorrect: null,
        parsedAnswer: null,
      }),
      ...bots("physics", "opus", "flagship", 0, 3, {
        parseStatus: "refused",
        isCorrect: null,
        parsedAnswer: null,
      }),
    ];
    const [s] = summarize(humans("physics", 30, 40), rows, ["physics"]);
    expect(s!.flagship).toEqual({
      correct: 10,
      graded: 20,
      unparseable: 5,
      refused: 3,
    });
    expect(s!.gapPoints).toBeCloseTo(75 - 50);
  });
});

describe("predict-the-bot candidates", () => {
  it("lists puzzles flagships mostly got wrong, with the modal wrong answer", () => {
    const rows: BotRow[] = [
      ...["B", "B", "C"].map((answer) => ({
        roundType: "physics" as const,
        slug: "p1",
        modelLabel: "opus",
        tier: "flagship" as const,
        parseStatus: "parsed" as const,
        isCorrect: false,
        parsedAnswer: answer,
      })),
      {
        roundType: "physics",
        slug: "p2",
        modelLabel: "opus",
        tier: "flagship",
        parseStatus: "parsed",
        isCorrect: true,
        parsedAnswer: "A",
      },
      {
        roundType: "physics",
        slug: "p3",
        modelLabel: "haiku",
        tier: "lightweight",
        parseStatus: "parsed",
        isCorrect: false,
        parsedAnswer: "C",
      },
    ];
    expect(predictTheBotCandidates(rows)).toEqual([
      { slug: "p1", runs: 3, wrong: 3, modal: "B" },
    ]);
  });
});

describe("renderReport with no data yet", () => {
  it("still renders a well-formed table", () => {
    const report = renderReport(
      summarize([], [], ["physics"]),
      [],
      "2026-12-08",
    );
    const table = report.split(/\r?\n/).filter((line) => line.startsWith("|"));
    const columns = table.map((line) => line.split("|").length);
    expect(new Set(columns).size).toBe(1);
    expect(report).not.toContain("|  |");
  });
});

describe("renderReport with excluded sessions", () => {
  it("says how many sessions were left out", () => {
    const summaries = summarize([], [], ["physics"]);
    expect(renderReport(summaries, [], "2026-12-08", 2)).toContain(
      "2 playtest sessions were excluded",
    );
    expect(renderReport(summaries, [], "2026-12-08")).not.toContain("excluded");
  });
});

describe("renderReport", () => {
  it("renders a row per round type with verdicts and caveats", () => {
    const summaries = summarize(
      [...humans("physics", 32, 40), ...humans("shell_game", 10, 12)],
      bots("physics", "opus", "flagship", 6, 30),
      ["physics", "shell_game"],
    );
    const report = renderReport(summaries, [], "2026-12-08");
    expect(report).toContain("| Intuitive physics | 80% of 40 |");
    expect(report).toContain("| keep |");
    expect(report).toContain("| Shell game | 83% of 12 |");
    expect(report).toContain("not enough data");
    expect(report).toContain("never counted as wrong");
  });
});
