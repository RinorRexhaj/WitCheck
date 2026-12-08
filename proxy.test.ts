import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import {
  PLAYER_COOKIE,
  playerSecret,
  readPlayer,
  signPlayer,
} from "@/lib/player";

import { proxy } from "./proxy";

const EXISTING = "6f1c2f4e-9b1a-4c3d-8e2f-1a2b3c4d5e6f";

function issuedCookie(response: Response): string | undefined {
  const header = response.headers.get("set-cookie") ?? "";
  return /wc_pid=([^;]+)/.exec(header)?.[1];
}

describe("proxy player cookie", () => {
  it("issues a new signed httpOnly cookie on first visit", async () => {
    const response = await proxy(new NextRequest("http://localhost/"));
    const header = (response.headers.get("set-cookie") ?? "").toLowerCase();
    const value = issuedCookie(response);
    const player = await readPlayer(value, playerSecret());
    expect(player).not.toBeNull();
    expect(Math.abs(player!.issuedAt - Date.now())).toBeLessThan(5_000);
    expect(header).toContain("httponly");
    expect(header).toContain("samesite=lax");
  });

  it("forwards the new cookie to the current request", async () => {
    const response = await proxy(new NextRequest("http://localhost/play"));
    const issued = issuedCookie(response);
    const forwarded = response.headers.get("x-middleware-request-cookie") ?? "";
    expect(forwarded).toContain(`${PLAYER_COOKIE}=${issued}`);
  });

  it("keeps a valid signed cookie", async () => {
    const value = await signPlayer(
      EXISTING,
      Date.now() - 60_000,
      playerSecret(),
    );
    const request = new NextRequest("http://localhost/", {
      headers: { cookie: `${PLAYER_COOKIE}=${value}` },
    });
    expect(issuedCookie(await proxy(request))).toBeUndefined();
  });

  it("signs an old unsigned cookie without changing the ID", async () => {
    const request = new NextRequest("http://localhost/", {
      headers: { cookie: `${PLAYER_COOKIE}=${EXISTING}` },
    });
    const player = await readPlayer(
      issuedCookie(await proxy(request)),
      playerSecret(),
    );
    expect(player?.id).toBe(EXISTING);
  });

  it("replaces a forged or malformed cookie with a new ID", async () => {
    for (const bad of ["not-a-uuid", `${EXISTING}.1700000000.forged`]) {
      const request = new NextRequest("http://localhost/", {
        headers: { cookie: `${PLAYER_COOKIE}=${bad}` },
      });
      const player = await readPlayer(
        issuedCookie(await proxy(request)),
        playerSecret(),
      );
      expect(player).not.toBeNull();
      expect(player!.id).not.toBe(EXISTING);
    }
  });
});
