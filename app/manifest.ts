import type { MetadataRoute } from "next";

import { BRAND_ACCENT } from "@/lib/brand";

/**
 * The web app manifest: name, colours and icons when WitCheck is added to a
 * phone's home screen. Icons come from lib/brand.ts (`pnpm brand:icons`).
 * Not "maskable": the mark's top-right stroke reaches past the safe circle.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WitCheck · Turing Trap",
    short_name: "WitCheck",
    description:
      "Can you outwit today's AI? A two-minute daily puzzle run against a real AI model.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F4F2",
    theme_color: BRAND_ACCENT,
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
