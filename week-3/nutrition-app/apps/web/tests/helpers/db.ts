import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Create a fresh temp directory + sqlite file path and point the app's db at it
 * via CALORIE_DB_PATH. Call BEFORE the first import of any module that pulls in
 * `@/lib/db` (the db module is a singleton evaluated on first import).
 *
 * Returns a cleanup() that removes the temp dir.
 */
export function useTempDb(): { dbPath: string; cleanup: () => void } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "calorie-test-"));
  const dbPath = path.join(dir, "calorie.db");
  process.env.CALORIE_DB_PATH = dbPath;
  (process.env as Record<string, string>).NODE_ENV = "test";
  return {
    dbPath,
    cleanup() {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    },
  };
}
