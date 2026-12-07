import { existsSync } from "node:fs";

/**
 * Loads `.env.local`, then `.env`, into `process.env` for CLI scripts.
 * Variables that are already set (for example in CI) are not overridden, and
 * the earlier file wins when both define a variable.
 */
export function loadLocalEnv(
  files: readonly string[] = [".env.local", ".env"],
): void {
  for (const file of files) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
}

/** `host:port/database` of a connection string, without credentials. */
export function describeDatabase(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    return "(unparseable connection string)";
  }
}
