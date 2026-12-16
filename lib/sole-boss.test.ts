import { readFileSync } from "node:fs";

import { expect, it } from "vitest";

import { SOLE_BOSS, tierLine } from "./game";

it("is the model the pipeline runs", () => {
  const pipeline = readFileSync("pipeline/src/pipeline/api_runs.py", "utf8");
  const constant = (name: string) =>
    new RegExp(`^${name} = "([^"]+)"$`, "m").exec(pipeline)?.[1];
  expect(SOLE_BOSS).toEqual({
    modelId: constant("MODEL_ID"),
    displayName: constant("DISPLAY_NAME"),
    tier: constant("TIER"),
  });
});

it("promises no weekdays while one boss plays every day", () => {
  expect(tierLine("lightweight")).toBe("Lightweight");
});
