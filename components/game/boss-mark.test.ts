import { describe, expect, it } from "vitest";

import { monogram } from "./boss-mark";

describe("monogram", () => {
  it("takes up to two initials from the model name", () => {
    expect(monogram("Opus 5.5")).toBe("O5");
    expect(monogram("claude-haiku-5-5")).toBe("CH");
    expect(monogram("Gemini")).toBe("G");
  });

  it("skips fake-boss labels and handles empty names", () => {
    expect(monogram("[FAKE LIGHTWEIGHT BOSS]")).toBe("L");
    expect(monogram("")).toBe("?");
  });
});
