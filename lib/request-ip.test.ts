import { describe, expect, it } from "vitest";

import { clientIp, hashIp } from "./request-ip";

describe("clientIp", () => {
  const headers = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" });

  it("reads the first forwarded hop behind a trusted proxy", () => {
    expect(clientIp(headers, "vercel")).toBe("203.0.113.7");
  });

  it("ignores the spoofable header without a trusted proxy", () => {
    expect(clientIp(headers, "none")).toBeNull();
  });

  it("returns null when the header is missing", () => {
    expect(clientIp(new Headers(), "vercel")).toBeNull();
  });
});

describe("hashIp", () => {
  it("is a stable SHA-256 hex digest that hides the address", () => {
    const hash = hashIp("203.0.113.7");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(hashIp("203.0.113.7"));
    expect(hash).not.toContain("203");
  });
});
