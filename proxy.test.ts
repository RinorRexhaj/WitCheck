import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { PLAYER_COOKIE, isPlayerId } from "@/lib/player";

import { proxy } from "./proxy";

const EXISTING = "6f1c2f4e-9b1a-4c3d-8e2f-1a2b3c4d5e6f";

function setCookieHeader(response: Response): string {
  return response.headers.get("set-cookie") ?? "";
}

describe("proxy player cookie", () => {
  it("issues a new httpOnly player cookie on first visit", () => {
    const response = proxy(new NextRequest("http://localhost/"));
    const header = setCookieHeader(response);
    const id = /wc_pid=([^;]+)/.exec(header)?.[1];
    expect(isPlayerId(id)).toBe(true);
    expect(header.toLowerCase()).toContain("httponly");
    expect(header.toLowerCase()).toContain("samesite=lax");
    expect(header).toContain("Path=/");
  });

  it("forwards the new ID to the current request", () => {
    const response = proxy(new NextRequest("http://localhost/play"));
    const issued = /wc_pid=([^;]+)/.exec(setCookieHeader(response))?.[1];
    const forwarded = response.headers.get("x-middleware-request-cookie") ?? "";
    expect(issued).toBeDefined();
    expect(forwarded).toContain(`${PLAYER_COOKIE}=${issued}`);
  });

  it("keeps a valid existing cookie", () => {
    const request = new NextRequest("http://localhost/", {
      headers: { cookie: `${PLAYER_COOKIE}=${EXISTING}` },
    });
    expect(setCookieHeader(proxy(request))).toBe("");
  });

  it("replaces a malformed cookie", () => {
    const request = new NextRequest("http://localhost/", {
      headers: { cookie: `${PLAYER_COOKIE}=not-a-uuid` },
    });
    const id = /wc_pid=([^;]+)/.exec(setCookieHeader(proxy(request)))?.[1];
    expect(isPlayerId(id)).toBe(true);
  });
});
