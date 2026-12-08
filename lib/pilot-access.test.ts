import { describe, expect, it } from "vitest";

import { hasPilotAccess, pilotCookieFor, pilotIsOpen } from "./pilot-access";

const PROD = { NODE_ENV: "production", PILOT_TOKEN: "invite-token-123" };

describe("pilot access", () => {
  it("is closed in production without a token, open in development", () => {
    expect(pilotIsOpen({ NODE_ENV: "production" })).toBe(false);
    expect(pilotIsOpen({ NODE_ENV: "development" })).toBe(true);
    expect(pilotIsOpen({ NODE_ENV: "development", PILOT_TOKEN: "x" })).toBe(
      false,
    );
  });

  it("grants access only with the cookie from the right token", async () => {
    expect(await pilotCookieFor("wrong", PROD)).toBeNull();
    expect(await pilotCookieFor(null, PROD)).toBeNull();
    const cookie = await pilotCookieFor("invite-token-123", PROD);
    expect(cookie).toMatch(/^[0-9a-f]{64}$/);
    expect(cookie).not.toContain("invite");
    expect(await hasPilotAccess(cookie!, PROD)).toBe(true);
    expect(await hasPilotAccess("0".repeat(64), PROD)).toBe(false);
    expect(await hasPilotAccess(undefined, PROD)).toBe(false);
    expect(await hasPilotAccess(cookie!, { NODE_ENV: "production" })).toBe(
      false,
    );
  });
});
