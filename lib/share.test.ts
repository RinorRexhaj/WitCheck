import { describe, expect, it } from "vitest";

import { challengeLine, humanityStatus, shareText } from "./share";

describe("shareText", () => {
  it("has no answers, only squares and scores", () => {
    expect(
      shareText(
        {
          gameNumber: 340,
          bossName: "Some Model",
          score: 4,
          par: 2,
          meRounds: [true, true, false, false, true],
          aiRounds: [false, false, true, true, false],
        },
        "https://example.test",
      ),
    ).toBe(
      [
        "WitCheck #340 · vs Some Model",
        "Me 4 – AI 2 · Beat the boss",
        "Me ■■□□■",
        "AI □□■■□",
        "https://example.test",
      ].join("\n"),
    );
  });
});

describe("humanityStatus", () => {
  it("describes today's balance", () => {
    expect(humanityStatus(0, 0)).toBe("Early days: few results today yet");
    expect(humanityStatus(3, 1)).toBe("Early days: few results today yet");
    expect(humanityStatus(6, 2)).toBe("Humanity is winning today · 75%");
    expect(humanityStatus(2, 6)).toBe("Humanity is losing today · 25%");
    expect(humanityStatus(3, 3)).toMatch(/level/);
    expect(humanityStatus(6, 2, "on Mon 7 Dec")).toBe(
      "Humanity is winning on Mon 7 Dec · 75%",
    );
  });
});

describe("challengeLine", () => {
  it("asks something a friend can really do", () => {
    expect(challengeLine(4, "Boss")).toBe("Can you beat 4 against Boss?");
    expect(challengeLine(0, "Boss")).toBe("Can you score against Boss?");
    // 6 is the highest score there is.
    expect(challengeLine(6, "Boss")).toBe("Can you match 6 against Boss?");
  });
});
