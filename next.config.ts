import type { NextConfig } from "next";

import { NOINDEX_HEADER_PATHS } from "./lib/seo";

const nextConfig: NextConfig = {
  // Pages are dynamic by default; reading the clock or the database outside a
  // <Suspense> boundary fails the build, which protects the server-side UTC
  // "today" rule (CLAUDE.md rule 2).
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // `next dev` blocks its HMR socket for any host but localhost, and pages
  // opened at 127.0.0.1 (Playwright's base URL) then never hydrate. Dev only.
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    // Dev only. With React's debug channel on (the Next 16 default), debug
    // info comes over the HMR socket, and the first server action after
    // `next dev` starts often never resolved: the reply's `D"$2"` row waited
    // for a debug chunk that never arrived (Next.js 16.5 upstream). Inline
    // debug info avoids that. See CLAUDE.md before removing this.
    reactDebugChannel: false,
  },
  // Basic security headers for every route (docs/LAUNCH.md). No script-src:
  // a nonce CSP needs every page rendered per request, and our prerendered
  // static shells (Cache Components) carry no nonce, so it would block
  // hydration; see DECISIONS 2026-12-08. Inline puzzle SVGs are rebuilt from
  // an allowlist instead (lib/puzzles/svg-sanitize.ts).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      // Personal pages stay out of search even before their streamed
      // `noindex` meta tag arrives (lib/seo.ts).
      ...NOINDEX_HEADER_PATHS.map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      })),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
