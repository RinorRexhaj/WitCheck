import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BossDetails } from "./boss-details";

const boss = {
  displayName: "Haiku 5.5",
  provider: "anthropic",
  tier: "lightweight" as const,
};

describe("Which AI is it?", () => {
  it("is a closed button that names the panel it opens", () => {
    const html = renderToStaticMarkup(<BossDetails boss={boss} show />);
    expect(html).toMatch(/<button[^>]*aria-expanded="false"/);
    const controls = html.match(/aria-controls="([^"]+)"/)![1];
    expect(html).toMatch(new RegExp(`<div id="${controls}" hidden=""`));
    expect(html).toContain("Which AI is it?");
  });

  it("gives the name, maker, strength and how it was run", () => {
    const html = renderToStaticMarkup(<BossDetails boss={boss} show />);
    for (const words of ["Haiku 5.5", "Anthropic", "Lightweight"])
      expect(html).toContain(words);
    expect(html).toContain('href="/rules#todays-boss"');
  });

  it("isn't needed while the main screens name the model", () => {
    expect(renderToStaticMarkup(<BossDetails boss={boss} show={false} />)).toBe(
      "",
    );
  });
});
