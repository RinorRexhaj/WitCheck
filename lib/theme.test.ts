import { describe, expect, it } from "vitest";

import { THEME_SCRIPT, THEME_STORAGE_KEY, resolveTheme } from "./theme";

/** Runs the inline script on the server's <html class="dark">. */
function runThemeScript(stored: string | null, throwOnStorage = false) {
  const classes = new Set(["dark"]);
  const localStorage = {
    getItem: (key: string) => {
      if (throwOnStorage) throw new Error("storage blocked");
      return key === THEME_STORAGE_KEY ? stored : null;
    },
  };
  const document = {
    documentElement: {
      classList: {
        remove: (name: string) => classes.delete(name),
      },
    },
  };
  new Function("localStorage", "document", THEME_SCRIPT)(
    localStorage,
    document,
  );
  return classes.has("dark");
}

describe("theme", () => {
  it.each([
    ["dark", "dark"],
    ["light", "light"],
    [null, "dark"],
    ["garbage", "dark"],
  ] as const)("stored %j resolves to %s", (stored, expected) => {
    expect(resolveTheme(stored)).toBe(expected);
    expect(runThemeScript(stored)).toBe(expected === "dark");
  });

  it("stays dark when storage is blocked", () => {
    expect(runThemeScript(null, true)).toBe(true);
  });
});
