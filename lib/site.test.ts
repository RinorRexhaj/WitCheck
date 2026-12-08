import { describe, expect, it } from "vitest";

import { siteUrl } from "./site";

describe("siteUrl", () => {
  it("prefers SITE_URL", () => {
    expect(
      siteUrl({
        SITE_URL: "https://witcheck.example",
        VERCEL_URL: "x.vercel.app",
      }).href,
    ).toBe("https://witcheck.example/");
  });

  it("uses the production domain in production and the deployment URL in previews", () => {
    const vercel = {
      VERCEL_PROJECT_PRODUCTION_URL: "witcheck.example",
      VERCEL_URL: "witcheck-abc123.vercel.app",
    };
    expect(siteUrl({ ...vercel, VERCEL_ENV: "production" }).host).toBe(
      "witcheck.example",
    );
    expect(siteUrl({ ...vercel, VERCEL_ENV: "preview" }).host).toBe(
      "witcheck-abc123.vercel.app",
    );
  });

  it("falls back to localhost", () => {
    expect(siteUrl({}).href).toBe("http://localhost:3000/");
    expect(siteUrl({ PORT: "3100" }).href).toBe("http://localhost:3100/");
  });

  it("rejects a malformed SITE_URL instead of guessing", () => {
    expect(() => siteUrl({ SITE_URL: "not a url" })).toThrow();
  });
});
