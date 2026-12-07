/**
 * Architecture boundaries for the web app:
 * - it never touches model API keys (CLAUDE.md rule 4);
 * - it never imports from the Python pipeline.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const APP_DIRS = ["app", "components", "lib", "db"];
const APP_FILES = ["proxy.ts", "next.config.ts"];
const SOURCE = /\.(ts|tsx|mts|js|mjs)$/;
const TEST_FILE = /\.test\.(ts|tsx)$/;

function sourceFiles(dir: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  return entries.flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return SOURCE.test(entry) ? [path] : [];
  });
}

const files = [
  ...APP_DIRS.flatMap((dir) => sourceFiles(join(ROOT, dir))),
  ...APP_FILES.map((file) => join(ROOT, file)).filter((path) => {
    try {
      return statSync(path).isFile();
    } catch {
      return false;
    }
  }),
].map((path) => relative(ROOT, path));

// Tests may name the keys to assert they are absent; app code may not.
const appCode = files.filter((file) => !TEST_FILE.test(file));

describe("web app boundaries", () => {
  it("scans the app's source files", () => {
    expect(appCode.length).toBeGreaterThan(5);
  });

  it("never references model API keys", () => {
    const offenders = appCode.filter((file) =>
      /ANTHROPIC|OPENAI_API_KEY|GEMINI_API_KEY/.test(
        readFileSync(join(ROOT, file), "utf8"),
      ),
    );
    expect(offenders).toEqual([]);
  });

  it("never imports from the pipeline", () => {
    const offenders = files.filter((file) =>
      /from\s+["'][^"']*\bpipeline\b|import\(\s*["'][^"']*\bpipeline\b/.test(
        readFileSync(join(ROOT, file), "utf8"),
      ),
    );
    expect(offenders).toEqual([]);
  });
});
