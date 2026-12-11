import { describe, expect, it } from "vitest";

import {
  AI_TRAINING_CRAWLERS,
  DISALLOWED_PATHS,
  NOINDEX_HEADER_PATHS,
  indexable,
  llmsTxt,
  robotsFor,
  sitemapFor,
  websiteJsonLd,
} from "./seo";
import { shareImagePath } from "./share";

const LIVE = {
  VERCEL_ENV: "production",
  NODE_ENV: "production",
  SITE_URL: "https://witcheck.io",
};
const PREVIEW = {
  VERCEL_ENV: "preview",
  NODE_ENV: "production",
  VERCEL_URL: "witcheck-git-pilot-x.vercel.app",
};

describe("indexable", () => {
  it("is true only for the live site", () => {
    expect(indexable(LIVE)).toBe(true);
    expect(indexable(PREVIEW)).toBe(false);
    expect(
      indexable({ NODE_ENV: "production", SITE_URL: "https://x.io" }),
    ).toBe(true);
    expect(indexable({ NODE_ENV: "production" })).toBe(false);
    expect(
      indexable({ NODE_ENV: "development", SITE_URL: "https://x.io" }),
    ).toBe(false);
  });
});

describe("robotsFor", () => {
  it("opens the live site, minus the API, pilot and dev tools, and points to the sitemap", () => {
    expect(robotsFor(LIVE)).toEqual({
      rules: [
        { userAgent: "*", allow: "/", disallow: DISALLOWED_PATHS },
        { userAgent: AI_TRAINING_CRAWLERS, disallow: "/" },
      ],
      sitemap: "https://witcheck.io/sitemap.xml",
    });
    expect(AI_TRAINING_CRAWLERS).toEqual(
      expect.arrayContaining(["GPTBot", "ClaudeBot", "CCBot"]),
    );
    expect(DISALLOWED_PATHS).toEqual(["/api/", "/pilot", "/dev/"]);
  });

  it("closes previews to every crawler", () => {
    expect(robotsFor(PREVIEW)).toEqual({
      rules: { userAgent: "*", disallow: "/" },
    });
  });
});

describe("sitemapFor", () => {
  it("lists the public pages with absolute URLs, and nothing on previews", () => {
    const urls = sitemapFor(LIVE).map((entry) => entry.url);
    expect(urls).toEqual([
      "https://witcheck.io/",
      "https://witcheck.io/days",
      "https://witcheck.io/rules",
      "https://witcheck.io/roster",
      "https://witcheck.io/suggest",
      "https://witcheck.io/feedback",
    ]);
    expect(sitemapFor(PREVIEW)).toEqual([]);
    const withDays = sitemapFor(LIVE, [{ gameNumber: 343, day: "2026-12-10" }]);
    expect(withDays.at(-1)).toMatchObject({
      url: "https://witcheck.io/days/343",
      lastModified: "2026-12-10",
    });
  });
});

describe("llmsTxt", () => {
  it("summarises the site with absolute links and no private paths", () => {
    const text = llmsTxt(LIVE);
    expect(text.startsWith("# WitCheck\n")).toBe(true);
    expect(text).toContain("(https://witcheck.io/rules)");
    for (const path of ["/pilot", "/dev/", "/api/"])
      expect(text).not.toContain(path);
  });
});

describe("websiteJsonLd", () => {
  it("is valid JSON that can't close its script tag", () => {
    const json = websiteJsonLd({ SITE_URL: "https://witcheck.io/</script>" });
    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toMatchObject({
      "@type": "WebSite",
      name: "WitCheck",
    });
  });
});

describe("share preview image", () => {
  it("is not under a robots.txt disallow, so X and LinkedIn can fetch it", () => {
    const path = shareImagePath("Ab3dE6gH9k");
    expect(path).toBe("/s/Ab3dE6gH9k/card.png");
    for (const disallowed of DISALLOWED_PATHS) {
      expect(path.startsWith(disallowed)).toBe(false);
    }
  });
});

describe("NOINDEX_HEADER_PATHS", () => {
  it("covers the personal pages and /play, but not the share image", () => {
    expect(NOINDEX_HEADER_PATHS).toEqual([
      "/s/:id",
      "/results",
      "/share",
      "/play",
    ]);
    // A one-segment pattern: /s/<id>/card.png must stay fetchable and unmarked.
    expect(NOINDEX_HEADER_PATHS).not.toContain("/s/:path*");
  });
});
