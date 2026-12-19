import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { markSvg } from "@/lib/brand";

import {
  APPLE_ICON_SIZE,
  FAVICON_SIZES,
  MANIFEST_ICON_SIZES,
  appleIconPng,
  faviconIco,
  squarePng,
} from "./brand-icons";

describe("brand icons", () => {
  it("app/icon.svg is the current mark (run pnpm brand:icons)", () => {
    expect(readFileSync("app/icon.svg", "utf8")).toBe(
      markSvg({ rounded: true }),
    );
  });

  it("app/favicon.ico is the current mark at every size (run pnpm brand:icons)", () => {
    const ico = readFileSync("app/favicon.ico");
    expect(ico.readUInt16LE(4)).toBe(FAVICON_SIZES.length);
    FAVICON_SIZES.forEach((size, i) => {
      const entry = 6 + 16 * i;
      const png = ico.subarray(ico.readUInt32LE(entry + 12));
      expect(ico.readUInt8(entry)).toBe(size);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([
        size,
        size,
      ]);
    });
    expect(ico.equals(faviconIco())).toBe(true);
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
