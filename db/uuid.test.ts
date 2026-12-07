import { describe, expect, it } from "vitest";

import { uuidV5 } from "./uuid";

const DNS_NAMESPACE = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

describe("uuidV5", () => {
  it("matches the standard test vector", () => {
    expect(uuidV5("www.example.com", DNS_NAMESPACE)).toBe(
      "2ed6657d-e927-568b-95e1-2665a8aea6a2",
    );
  });

  it("is deterministic and sets version 5 and the RFC variant", () => {
    const id = uuidV5("2026-12-07/round/1/puzzle", DNS_NAMESPACE);
    expect(uuidV5("2026-12-07/round/1/puzzle", DNS_NAMESPACE)).toBe(id);
    expect(id[14]).toBe("5");
    expect(["8", "9", "a", "b"]).toContain(id[19]);
  });

  it("gives different names different IDs", () => {
    expect(uuidV5("a", DNS_NAMESPACE)).not.toBe(uuidV5("b", DNS_NAMESPACE));
  });

  it("rejects a namespace that is not a UUID", () => {
    expect(() => uuidV5("a", "not-a-uuid")).toThrow();
  });
});
