import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { rejectUnsafePost } from "./http";

const post = (headers: Record<string, string>) =>
  new NextRequest("http://witcheck.test/api/submit", {
    method: "POST",
    headers: { host: "witcheck.test", ...headers },
  });

describe("rejectUnsafePost", () => {
  it("lets same-site JSON through", () => {
    expect(
      rejectUnsafePost(post({ "content-type": "application/json" })),
    ).toBeNull();
    expect(
      rejectUnsafePost(
        post({
          "content-type": "application/json; charset=utf-8",
          "sec-fetch-site": "same-origin",
          origin: "http://witcheck.test",
        }),
      ),
    ).toBeNull();
  });

  it("refuses non-JSON bodies with 415", () => {
    for (const type of ["text/plain", "application/x-www-form-urlencoded", ""])
      expect(rejectUnsafePost(post({ "content-type": type }))?.status).toBe(
        415,
      );
    expect(
      rejectUnsafePost(post({ "content-type": "application/jsonx" }))?.status,
    ).toBe(415);
  });

  it("refuses cross-site requests with 403", () => {
    const json = { "content-type": "application/json" };
    expect(
      rejectUnsafePost(post({ ...json, "sec-fetch-site": "cross-site" }))
        ?.status,
    ).toBe(403);
    expect(
      rejectUnsafePost(post({ ...json, origin: "https://evil.example" }))
        ?.status,
    ).toBe(403);
    expect(rejectUnsafePost(post({ ...json, origin: "null" }))?.status).toBe(
      403,
    );
  });
});
