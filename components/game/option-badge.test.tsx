import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { gridDocument } from "@/lib/puzzles/grid/grid";

import { OptionBadge } from "./option-badge";
import { GridImage } from "./puzzle-figure";
import { ResultsRow } from "./results-row";

/** Elements the HTML parser allows inside <p>, <button> and <label>. */
const BLOCK = /<(div|p|ul|ol|section|figure|pre|h[1-6])\b/;

const badge = (
  <OptionBadge
    index={1}
    label="Option 2"
    picture={
      <GridImage
        svg={gridDocument(
          [
            [0, 1],
            [2, 0],
          ],
          "Option 2",
        )}
      />
    }
  />
);

describe("a grid answer shown as a picture", () => {
  it("is phrasing content, so it can sit inside a paragraph", () => {
    const html = renderToStaticMarkup(badge);
    expect(html).toContain("<svg");
    expect(html).not.toMatch(BLOCK);
  });

  it("keeps the results row valid, or /results fails to hydrate", () => {
    const html = renderToStaticMarkup(
      <ResultsRow
        name="4 · Grid rule"
        you="Lost"
        botRuns="1 / 3"
        botRunsLabel="boss right in 1 of 3 runs"
        modalWrongAnswer={badge}
        optionNumbers={{ A: 1, B: 2, C: 3 }}
        puzzleId="p"
        detail={{
          prompt: "Which grid?",
          yours: badge,
          correct: badge,
          won: false,
          credit: null,
          reportHref: "/feedback",
        }}
      />,
    );
    const inside = [
      ...html.matchAll(/<(p|button)\b[^>]*>([\s\S]*?)<\/\1>/g),
    ].map((m) => m[2]);
    expect(inside.length).toBeGreaterThan(3);
    for (const content of inside) expect(content).not.toMatch(BLOCK);
  });
});

describe("an option in words", () => {
  it("keeps its key number apart from an answer that is a number", () => {
    const html = renderToStaticMarkup(<OptionBadge index={0} label="2" />);
    expect(html).not.toContain("1 · 2");
    // The boxed key is for the eye; screen readers hear "option 1: 2".
    expect(html).toMatch(/<span aria-hidden="true"[^>]*border[^>]*>1<\/span>/);
    const spoken = html
      .replace(/<span aria-hidden="true"[^>]*>.*?<\/span>/g, "")
      .replace(/<[^>]+>/g, "");
    expect(spoken).toBe("option 1: 2");
  });
});
