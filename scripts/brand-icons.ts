/**
 * Writes the favicon (app/icon.svg) and the Apple touch icon
 * (app/apple-icon.png, 180 px) from lib/brand.ts: `pnpm brand:icons`.
 * Next.js serves both by file convention. A test checks they're current.
 */
import { writeFileSync } from "node:fs";

import { Resvg } from "@resvg/resvg-js";

import { markSvg } from "@/lib/brand";

export const APPLE_ICON_SIZE = 180;

export function appleIconPng(): Buffer {
  return Buffer.from(
    new Resvg(markSvg({ rounded: false }), {
      fitTo: { mode: "width", value: APPLE_ICON_SIZE },
    })
      .render()
      .asPng(),
  );
}

function main(): void {
  writeFileSync("app/icon.svg", markSvg({ rounded: true }));
  writeFileSync("app/apple-icon.png", appleIconPng());
  console.log("Wrote app/icon.svg and app/apple-icon.png.");
}

if (process.argv[1]?.endsWith("brand-icons.ts")) main();
