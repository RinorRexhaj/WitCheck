/**
 * Writes the favicon (app/icon.svg, and app/favicon.ico for crawlers and
 * browsers that ask for /favicon.ico), the Apple touch icon
 * (app/apple-icon.png, 180 px) and the manifest icons
 * (public/brand/icon-192.png, icon-512.png) from lib/brand.ts:
 * `pnpm brand:icons`.
 * Next.js serves the app/ ones by file convention. A test checks they're current.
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

/** Google Search wants 48 px or more; browsers pick the smaller ones. */
export const FAVICON_SIZES = [16, 32, 48] as const;

/** An .ico holding one PNG per size (rounded, like icon.svg). */
export function faviconIco(): Buffer {
  const images = FAVICON_SIZES.map((size) =>
    Buffer.from(
      new Resvg(markSvg({ rounded: true }), {
        fitTo: { mode: "width", value: size },
      })
        .render()
        .asPng(),
    ),
  );
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach((png, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(FAVICON_SIZES[i]!, entry); // width
    header.writeUInt8(FAVICON_SIZES[i]!, entry + 1); // height
    header.writeUInt16LE(1, entry + 4); // colour planes
    header.writeUInt16LE(32, entry + 6); // bits per pixel
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images]);
}

function main(): void {
  writeFileSync("app/icon.svg", markSvg({ rounded: true }));
  writeFileSync("app/favicon.ico", faviconIco());
  writeFileSync("app/apple-icon.png", appleIconPng());
  mkdirSync("public/brand", { recursive: true });
  for (const size of MANIFEST_ICON_SIZES)
    writeFileSync(`public/brand/icon-${size}.png`, squarePng(size));
  console.log(
    "Wrote app/icon.svg, app/favicon.ico, app/apple-icon.png and public/brand/icon-{192,512}.png.",
  );
}

if (process.argv[1]?.endsWith("brand-icons.ts")) main();
