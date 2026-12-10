import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { markSvg } from "@/lib/brand";

import {
  APPLE_ICON_SIZE,
  MANIFEST_ICON_SIZES,
  appleIconPng,
  squarePng,
} from "./brand-icons";

describe("brand icons", () => {
  it("app/icon.svg is the current mark (run pnpm brand:icons)", () => {
    expect(readFileSync("app/icon.svg", "utf8")).toBe(
      markSvg({ rounded: true }),
    );
  });

  it("app/apple-icon.png is the current mark at 180 px (run pnpm brand:icons)", () => {
    const png = readFileSync("app/apple-icon.png");
    // PNG header: width and height are the big-endian ints at bytes 16 and 20.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([
      APPLE_ICON_SIZE,
      APPLE_ICON_SIZE,
    ]);
    expect(png.equals(appleIconPng())).toBe(true);
  });

  it("the manifest icons are the current mark (run pnpm brand:icons)", () => {
    for (const size of MANIFEST_ICON_SIZES) {
      const png = readFileSync(`public/brand/icon-${size}.png`);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([
        size,
        size,
      ]);
      expect(png.equals(squarePng(size))).toBe(true);
    }
  });
});
