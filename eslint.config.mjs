import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import jsxA11y from "eslint-plugin-jsx-a11y";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The jsx-a11y plugin is registered by eslint-config-next; turn on its
    // full recommended rule set (accessibility is part of done).
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      "@typescript-eslint/no-explicit-any": "error",
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "cn",
              message:
                "Import cn from @/lib/utils: the bare package doesn't know our text sizes and drops colours.",
            },
          ],
          patterns: [
            {
              group: ["**/pipeline", "**/pipeline/**", "pipeline/**"],
              message: "The web app must never import from /pipeline.",
            },
          ],
        },
      ],
    },
  },
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    "pipeline/**",
    // Agent worktrees are other checkouts of this repo.
    ".claude/**",
  ]),
]);
