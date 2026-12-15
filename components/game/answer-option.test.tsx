import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AnswerOption, type OptionMark } from "./answer-option";
import { ShareCard } from "./share-card";

const labelClasses = (mark: OptionMark) =>
  /<label class="([^"]+)"/
    .exec(
      renderToStaticMarkup(
        <AnswerOption
          name="round-1"
          value="A"
          shortcut="1"
          label="Left"
          checked
          onSelect={() => {}}
          mark={mark}
        />,
      ),
    )![1]!
    .split(" ");

describe("a revealed answer", () => {
  it("has the border of its mark, not the default one as well", () => {
    expect(labelClasses("correct")).toContain("border-accent");
    expect(labelClasses("correct")).not.toContain("border-line");
    expect(labelClasses("wrong")).toContain("border-ink");
    expect(labelClasses("wrong")).not.toContain("border-line");
  });
});

describe("the share card", () => {
  it("shows a hidden boss round as ?, never as a miss", () => {
    const html = renderToStaticMarkup(
      <ShareCard
        gameNumber="1"
        bossName="Boss"
        meScore="3"
        aiScore="?"
        meRounds={[true, false, true, true, false]}
        aiRounds={[null, null, null, null, null]}
        status=""
      />,
    );
    expect(html.match(/border-dashed[^>]*>\?</g)).toHaveLength(5);
    expect(html).toContain("AI: round 1 unknown");
  });
});
