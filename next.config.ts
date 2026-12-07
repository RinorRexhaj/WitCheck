import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages are dynamic by default; reading the clock or the database outside a
  // <Suspense> boundary fails the build, which protects the server-side UTC
  // "today" rule (CLAUDE.md rule 2).
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Basic security headers for every route (docs/LAUNCH.md). A script CSP
  // needs per-request nonces and is left for the deploy.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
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
