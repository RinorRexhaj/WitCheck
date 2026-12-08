import { describe, expect, it } from "vitest";

import { playerSecret, readPlayer, signPlayer } from "./player";

const ID = "6f1c2f4e-9b1a-4c3d-8e2f-1a2b3c4d5e6f";
const SECRET = "s".repeat(32);

describe("signed player cookies", () => {
  it("round-trips the ID and issue time (to the second)", async () => {
    const value = await signPlayer(ID, 1_700_000_000_123, SECRET);
    expect(await readPlayer(value, SECRET)).toEqual({
      id: ID,
      issuedAt: 1_700_000_000_000,
    });
  });

  it("rejects unsigned, tampered or other-secret cookies", async () => {
    const value = await signPlayer(ID, 1_700_000_000_000, SECRET);
    const [id, seconds, sig] = value.split(".");
    expect(await readPlayer(ID, SECRET)).toBeNull();
    expect(
      await readPlayer(`${id}.${Number(seconds) - 600}.${sig}`, SECRET),
    ).toBeNull();
    expect(await readPlayer(value, "t".repeat(32))).toBeNull();
    expect(await readPlayer(`${id}.${seconds}.${sig}x`, SECRET)).toBeNull();
    expect(await readPlayer("", SECRET)).toBeNull();
  });

  it("requires a real secret in production only", () => {
    expect(() => playerSecret({ NODE_ENV: "production" })).toThrow(
      /PLAYER_COOKIE_SECRET/,
    );
    expect(playerSecret({ NODE_ENV: "test" })).toMatch(/dev-only/);
    expect(
      playerSecret({ NODE_ENV: "production", PLAYER_COOKIE_SECRET: SECRET }),
    ).toBe(SECRET);
  });
});
