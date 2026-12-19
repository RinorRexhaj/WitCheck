import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MIN_PUBLIC_COUNT } from "@/lib/game";

import { LiveScoreHeadline } from "./live-tug-of-war";

const render = (beat: number, lost: number) =>
  renderToStaticMarkup(
    <LiveScoreHeadline
      initial={{ allTime: { beat, lost }, today: { beat: 0, lost: 0 } }}
      bossName="Boss"
    />,
  );

describe("the Humans vs AI card", () => {
  it("says it's early instead of showing dashes or a small count", () => {
    for (const lost of [0, MIN_PUBLIC_COUNT - 1]) {
      const html = render(0, lost);
      expect(html).toContain("Too early to call");
      expect(html).toContain("Very quick ones are left out");
      expect(html).not.toContain("–");
      expect(html).not.toContain('role="img"');
    }
  });

  it("shows the score once there are enough games", () => {
    const html = render(MIN_PUBLIC_COUNT - 1, 1);
    expect(html).not.toContain("Too early to call");
    expect(html).toContain(`>${MIN_PUBLIC_COUNT - 1}</span>`);
  });
});
