import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages are dynamic by default; reading the clock or the database outside a
  // <Suspense> boundary fails the build, which protects the server-side UTC
  // "today" rule (CLAUDE.md rule 2).
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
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
