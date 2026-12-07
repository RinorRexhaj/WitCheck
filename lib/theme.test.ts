import { describe, expect, it } from "vitest";

import { THEME_SCRIPT, THEME_STORAGE_KEY, resolveTheme } from "./theme";

function runThemeScript(
  stored: string | null,
  systemDark: boolean,
  throwOnStorage = false,
) {
  const classes = new Set<string>();
  const localStorage = {
    getItem: (key: string) => {
      if (throwOnStorage) throw new Error("storage blocked");
      return key === THEME_STORAGE_KEY ? stored : null;
    },
  };
  const window = { matchMedia: () => ({ matches: systemDark }) };
  const document = {
    documentElement: {
      classList: {
        toggle: (name: string, force: boolean) =>
          force ? classes.add(name) : classes.delete(name),
      },
    },
  };
  new Function("localStorage", "window", "document", THEME_SCRIPT)(
    localStorage,
    window,
    document,
  );
  return classes.has("dark");
}

describe("theme", () => {
  it.each([
    ["dark", false, "dark"],
    ["light", true, "light"],
    [null, true, "dark"],
    [null, false, "light"],
    ["garbage", true, "dark"],
  ] as const)(
    "stored %j with system dark=%j resolves to %s",
    (stored, systemDark, expected) => {
      expect(resolveTheme(stored, systemDark)).toBe(expected);
      expect(runThemeScript(stored, systemDark)).toBe(expected === "dark");
    },
  );

  it("the inline script survives blocked storage", () => {
    expect(() => runThemeScript(null, true, true)).not.toThrow();
  });
});
