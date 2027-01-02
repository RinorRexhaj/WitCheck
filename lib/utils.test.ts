import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { buttonVariants } from "@/components/ui/button";

import { TOKEN_NAMES } from "./design/tokens";
import { THEME_NAMES, cn } from "./utils";

const css = readFileSync(
  join(import.meta.dirname, "../app/globals.css"),
  "utf8",
);

/** Names defined in globals.css as `--<scale>-<name>:`. */
const defined = (scale: string) =>
  [
    ...css.matchAll(
      new RegExp(`^\\s*--${scale}-([a-z0-9]+(?:-[a-z0-9]+)*):`, "gm"),
    ),
  ].map((m) => m[1]);

describe("cn knows the custom theme", () => {
  for (const scale of ["text", "radius", "animate"] as const)
    it(`lists every --${scale}-* name from globals.css`, () => {
      expect(defined(scale)).not.toEqual([]);
      expect([...THEME_NAMES[scale]].sort()).toEqual(defined(scale).sort());
    });

  for (const size of THEME_NAMES.text)
    it(`keeps every text colour next to text-${size}`, () => {
      for (const color of TOKEN_NAMES) {
        expect(cn(`text-${color}`, `text-${size}`)).toBe(
          `text-${color} text-${size}`,
        );
        expect(cn(`text-${size}`, `text-${color}`)).toBe(
          `text-${size} text-${color}`,
        );
      }
    });

  it("still lets the last size, colour or radius win", () => {
    expect(cn("text-small", "text-lead")).toBe("text-lead");
    expect(cn("text-base", "text-lead")).toBe("text-lead");
    expect(cn("text-muted", "text-ink")).toBe("text-ink");
    expect(cn("rounded-card", "rounded-full")).toBe("rounded-full");
  });

  it("keeps the label colour on every button", () => {
    const colors = {
      default: "text-btn-fg",
      outline: "text-ink",
      ghost: "text-ink",
    } as const;
    for (const variant of ["default", "outline", "ghost"] as const)
      for (const size of ["default", "sm", "lg", "xl"] as const)
        expect(
          cn(buttonVariants({ variant, size })).split(" "),
          `${variant} ${size}`,
        ).toContain(colors[variant]);
  });
});
