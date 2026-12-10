/**
 * Writes the favicon (app/icon.svg), the Apple touch icon
 * (app/apple-icon.png, 180 px) and the manifest icons
 * (public/brand/icon-192.png, icon-512.png) from lib/brand.ts:
 * `pnpm brand:icons`.
 * Next.js serves both by file convention. A test checks they're current.
 */
import { mkdirSync, writeFileSync } from "node:fs";

import { Resvg } from "@resvg/resvg-js";

import { markSvg } from "@/lib/brand";

export const APPLE_ICON_SIZE = 180;

export function appleIconPng(): Buffer {
  return squarePng(APPLE_ICON_SIZE);
}

/** Square PNGs for the web app manifest (Android home screens). */
export const MANIFEST_ICON_SIZES = [192, 512] as const;

export function squarePng(size: number): Buffer {
  return Buffer.from(
    new Resvg(markSvg({ rounded: false }), {
      fitTo: { mode: "width", value: size },
    })
      .render()
      .asPng(),
  );
}

function main(): void {
  writeFileSync("app/icon.svg", markSvg({ rounded: true }));
  writeFileSync("app/apple-icon.png", appleIconPng());
  mkdirSync("public/brand", { recursive: true });
  for (const size of MANIFEST_ICON_SIZES)
    writeFileSync(`public/brand/icon-${size}.png`, squarePng(size));
  console.log(
    "Wrote app/icon.svg, app/apple-icon.png and public/brand/icon-{192,512}.png.",
  );
}

if (process.argv[1]?.endsWith("brand-icons.ts")) main();
