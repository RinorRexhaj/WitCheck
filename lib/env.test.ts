import { describe, expect, it } from "vitest";

import { parseServerEnv } from "./env";

const VALID = {
  DATABASE_URL: "postgresql://user:secret@db.example.test:6543/postgres",
};

describe("parseServerEnv", () => {
  it("applies defaults", () => {
    expect(parseServerEnv(VALID)).toEqual({
      ...VALID,
      DATABASE_POOL_MAX: 3,
      TRUSTED_PROXY: "none",
      RATE_LIMIT_PLAYER_PER_MINUTE: 10,
      RATE_LIMIT_IP_PER_MINUTE: 30,
    });
  });

  it("rejects a missing or non-Postgres database URL without echoing it", () => {
    expect(() => parseServerEnv({})).toThrow(/DATABASE_URL/);
    const secret = "https://user:hunter2@example.test";
    let message = "";
    try {
      parseServerEnv({ DATABASE_URL: secret });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/DATABASE_URL/);
    expect(message).not.toContain("hunter2");
  });

  it("fails closed in production without a proxy setting or cookie secret", () => {
    expect(() => parseServerEnv({ ...VALID, NODE_ENV: "production" })).toThrow(
      /TRUSTED_PROXY, PLAYER_COOKIE_SECRET must be set/,
    );
    expect(
      parseServerEnv({
        ...VALID,
        NODE_ENV: "production",
        TRUSTED_PROXY: "none",
        PLAYER_COOKIE_SECRET: "x".repeat(32),
      }).TRUSTED_PROXY,
    ).toBe("none");
  });

  it("accepts each proxy mode and rejects others", () => {
    for (const mode of ["vercel", "x-real-ip", "hops:2", "none"])
      expect(
        parseServerEnv({ ...VALID, TRUSTED_PROXY: mode }).TRUSTED_PROXY,
      ).toBe(mode);
    expect(() =>
      parseServerEnv({ ...VALID, TRUSTED_PROXY: "cloudflare" }),
    ).toThrow(/TRUSTED_PROXY/);
  });

  it("does not expose model API keys to the app", () => {
    const env = parseServerEnv({ ...VALID, ANTHROPIC_API_KEY: "sk-test" });
    expect(Object.keys(env).some((key) => key.includes("ANTHROPIC"))).toBe(
      false,
    );
  });
});
