import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { parseCandidate } from "@/lib/puzzles/candidate";
import {
  inputHash,
  modelImageSvg,
  modelPrompt,
} from "@/lib/puzzles/model-input";

import { resultTemplate } from "./result-template";

describe("result template", () => {
  it("matches the fixture the pipeline parses", () => {
    const fixture = readFileSync(
      "pipeline/tests/fixtures/result_template.md",
      "utf8",
    ).replaceAll("\r\n", "\n");
    expect(
      resultTemplate(
        "physics-gears-row-0001",
        { label: "opus-5.5", tier: "flagship" },
        1,
      ),
    ).toBe(fixture);
  });
});

describe("model input", () => {
  const classic = parseCandidate({
    id: "altered-classic-test",
    roundType: "altered_classic",
    prompt: "How many crossings?",
    options: [
      { key: "A", label: "One" },
      { key: "B", label: "Three" },
      { key: "C", label: "Seven" },
    ],
    answerKey: "A",
    answerRule: "Everyone fits.",
    assets: { kind: "none" },
    generator: null,
    sourceNote: "Test",
    review: "pending",
  });

  it("asks for a final answer line and lists the options, without the answer", () => {
    const prompt = modelPrompt(classic);
    expect(prompt).toContain("A) One\nB) Three\nC) Seven");
    expect(prompt.endsWith("Final answer: <letter>")).toBe(true);
    expect(prompt).not.toContain("Everyone fits");
    expect(modelImageSvg(classic)).toBeNull();
  });

  it("hashes the prompt and image together", () => {
    const a = inputHash("prompt", null);
    expect(a).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(inputHash("prompt", new Uint8Array([1]))).not.toBe(a);
  });
});
