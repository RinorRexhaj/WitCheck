import { describe, expect, it } from "vitest";

import { pathOnlyUrl } from "./analytics-url";

describe("pathOnlyUrl", () => {
  it("drops query strings and fragments, keeps the path", () => {
    expect(
      pathOnlyUrl(
        "https://witcheck.io/feedback?kind=puzzle&day=2026-12-10&round=2&from=%2Fplay",
      ),
    ).toBe("https://witcheck.io/feedback");
    expect(pathOnlyUrl("https://witcheck.io/pilot?t=secret#top")).toBe(
      "https://witcheck.io/pilot",
    );
    expect(pathOnlyUrl("https://witcheck.io/s/Ab3dE6gH9k")).toBe(
      "https://witcheck.io/s/Ab3dE6gH9k",
    );
  });
});
