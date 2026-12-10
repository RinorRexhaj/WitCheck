import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL("./", import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\//, replacement: root },
      // `server-only` throws outside React Server Components; tests run in Node.
      {
        find: /^server-only$/,
        replacement: `${root}test/stubs/server-only.ts`,
      },
    ],
  },
  test: {
    environment: "node",
    // Each database test builds a fresh PGlite database and applies every
    // migration in beforeEach; under parallel load that can pass 10 s.
    hookTimeout: 30_000,
    include: ["**/*.test.ts", "**/*.test.tsx"],
    // .claude/ holds agent worktrees: other checkouts of this repo.
    exclude: [
      "node_modules/**",
      ".next/**",
      "e2e/**",
      "pipeline/**",
      ".claude/**",
    ],
  },
});
