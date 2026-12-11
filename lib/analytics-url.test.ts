import { describe, expect, it } from "vitest";

import { pathOnlyUrl } from "./analytics-url";

describe("pathOnlyUrl", () => {
  it("keeps only utm_source, cut to 64 characters", () => {
    expect(
      pathOnlyUrl(
        "https://witcheck.io/?utm_source=reddit&utm_campaign=launch&ref=x",
      ),
    ).toBe("https://witcheck.io/?utm_source=reddit");
    expect(
      pathOnlyUrl(`https://witcheck.io/?utm_source=${"a".repeat(100)}`),
    ).toBe(`https://witcheck.io/?utm_source=${"a".repeat(64)}`);
  });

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
