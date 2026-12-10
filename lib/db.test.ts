import { describe, expect, it } from "vitest";

import { appClientOptions, assertAppRole, databaseUser } from "./db";

describe("appClientOptions", () => {
  it("never pipelines queries through the transaction pooler", () => {
    // Pipelining behind a query without parameters hangs on Supavisor's
    // transaction mode (lib/db.ts); 1 would still allow a second query.
    const options = appClientOptions(3);
    expect(options.max_pipeline).toBe(0);
    expect(options.prepare).toBe(false);
    expect(options.max).toBe(3);
  });
});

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
