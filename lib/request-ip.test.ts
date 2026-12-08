import { describe, expect, it } from "vitest";

import { clientIp, dayIpKey, hashIp, ipBucket } from "./request-ip";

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

describe("other proxy modes", () => {
  it("reads x-real-ip, or the N-th entry from the right", () => {
    const h = new Headers({
      "x-real-ip": "198.51.100.4",
      "x-forwarded-for": "6.6.6.6, 203.0.113.7, 10.0.0.1",
    });
    expect(clientIp(h, "x-real-ip")).toBe("198.51.100.4");
    // The client can prepend fakes; trusted hops are appended on the right.
    expect(clientIp(h, "hops:2")).toBe("203.0.113.7");
    expect(clientIp(h, "hops:9")).toBeNull();
  });
});

describe("ipBucket", () => {
  it("keeps IPv4, buckets IPv6 by /64 and unwraps mapped IPv4", () => {
    expect(ipBucket("203.0.113.7")).toBe("203.0.113.7");
    expect(ipBucket("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(ipBucket("2001:0db8:0001:0002:ffff:0:0:9")).toBe(
      "2001:db8:1:2::/64",
    );
    expect(ipBucket("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(ipBucket("::ffff:192.0.2.1")).toBe("192.0.2.1");
  });

  it("puts every address of one /64 in one bucket", () => {
    const h = (ip: string) => new Headers({ "x-forwarded-for": ip });
    expect(clientIp(h("2001:db8:5:6::1"), "vercel")).toBe(
      clientIp(h("2001:db8:5:6:dead:beef:0:7"), "vercel"),
    );
  });
});

describe("dayIpKey", () => {
  it("differs by day, so keys can't be linked across days", () => {
    const a = dayIpKey("203.0.113.7", "2026-12-08", "k".repeat(32));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(dayIpKey("203.0.113.7", "2026-12-09", "k".repeat(32)));
    expect(a).not.toBe(hashIp("203.0.113.7"));
  });
});
