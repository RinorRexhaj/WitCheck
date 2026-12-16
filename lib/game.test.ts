import { describe, expect, it } from "vitest";

import { bossLabel, bossTitle, makerName, shareBossLabel } from "./game";

const haiku = { displayName: "Haiku 5.5", tier: "lightweight" as const };

describe("what the main screens call the boss", () => {
  it("is the AI boss while one model plays every day", () => {
    expect(bossLabel("Haiku 5.5", false)).toBe("the AI boss");
    expect(bossTitle("Haiku 5.5", false)).toBe("The AI boss");
  });

  it("is the model's name when several models take turns", () => {
    expect(bossLabel("Haiku 5.5", true)).toBe("Haiku 5.5");
    expect(bossTitle("Haiku 5.5", true)).toBe("Haiku 5.5");
    expect(shareBossLabel(haiku, true)).toBe("Haiku 5.5");
  });

  it("keeps the strength on shared results, so a win isn't oversold", () => {
    expect(shareBossLabel(haiku, false)).toBe("the AI boss (lightweight)");
  });
});

describe("makerName", () => {
  it("writes known makers properly and leaves others alone", () => {
    expect(makerName("anthropic")).toBe("Anthropic");
    expect(makerName("openai")).toBe("OpenAI");
    expect(makerName("fake")).toBe("fake");
  });
});
