import { describe, expect, it } from "vitest";

import { assertAppRole, databaseUser } from "./db";

const APP = "postgres://witcheck_app.ref:x@pooler.example:6543/postgres";
const OWNER = "postgres://postgres.ref:x@pooler.example:6543/postgres";

describe("assertAppRole", () => {
  it("reads the role from pooler user names", () => {
    expect(databaseUser(APP)).toBe("witcheck_app");
    expect(databaseUser(OWNER)).toBe("postgres");
  });

  it("refuses the owner role in production", () => {
    expect(() => assertAppRole(OWNER, { NODE_ENV: "production" })).toThrow(
      /not the least-privilege witcheck_app/,
    );
    expect(() => assertAppRole(APP, { NODE_ENV: "production" })).not.toThrow();
  });

  it("allows the owner only when told to, or outside production", () => {
    expect(() =>
      assertAppRole(OWNER, { NODE_ENV: "production", ALLOW_OWNER_DB: "1" }),
    ).not.toThrow();
    expect(() =>
      assertAppRole(OWNER, { NODE_ENV: "development" }),
    ).not.toThrow();
  });

  it("never puts the password in the message", () => {
    expect(() => assertAppRole(OWNER, { NODE_ENV: "production" })).toThrow(
      expect.not.objectContaining({ message: expect.stringContaining(":x@") }),
    );
  });
});
