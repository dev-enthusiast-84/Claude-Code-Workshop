import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const root = __dirname;

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  resolve: {
    alias: {
      "@": resolve(root, "src"),
    },
  },
  test: {
    // Node by default; DOM tests opt in via the *.dom.test.tsx glob below.
    environment: "node",
    globals: true,
    environmentMatchGlobs: [["**/*.dom.test.tsx", "jsdom"]],
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    // jest-dom matchers are only needed in the jsdom (component) tests.
    setupFiles: ["tests/setup.dom.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        // db.ts is thin driver plumbing whose uncovered lines are the
        // node:sqlite *fallback* path (createNodeSqliteDb + the catch that
        // degrades from better-sqlite3). That branch only runs when the
        // better-sqlite3 native binary fails to load, which cannot be forced
        // in tests: db.ts loads the driver via CJS `require("better-sqlite3")`
        // inside a function, and vitest's module mocking does not intercept
        // that nested require, so the primary driver always succeeds. The
        // default DB-path branch (no CALORIE_DB_PATH) is likewise excluded
        // since tests always point at an isolated temp file. The covered
        // primary path is exercised by every API/lib suite.
        "src/lib/db.ts",
      ],
      thresholds: {
        lines: 95,
        statements: 95,
      },
    },
  },
});
