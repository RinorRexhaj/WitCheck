import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { storedAssets } from "@/db/candidates";
import { generatorByName } from "@/lib/puzzles/registry";
import { parseAssets } from "@/lib/puzzles/assets";

import { PuzzleFigure } from "./puzzle-figure";

describe("a visual puzzle on the page", () => {
  const candidate = generatorByName("apple").generate(5);
  const assets = parseAssets("visual", storedAssets(candidate));

  it("is a finished picture: nothing of the drawing can be read", () => {
    const html = renderToStaticMarkup(<PuzzleFigure assets={assets} />);
    expect(html).toContain('src="data:image/png;base64,');
    expect(html).not.toMatch(/<svg|<circle|<path|<line|rotate\(/);
    expect(JSON.stringify(assets)).not.toContain("<svg");
  });

  it("has its description, and says it must be seen", () => {
    const html = renderToStaticMarkup(<PuzzleFigure assets={assets} />);
    expect(html).toMatch(/alt="A round cut apple/);
    expect(html).toContain("has to be seen to be solved");
  });

  it("is refused as a drawing, so one can't slip through", () => {
    expect(() => parseAssets("visual", candidate.assets)).toThrow();
  });
});
