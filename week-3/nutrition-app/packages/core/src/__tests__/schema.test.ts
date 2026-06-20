import { describe, it, expect } from "vitest";
import { SCHEMA_SQL, USER_COLUMN_MIGRATIONS } from "../schema";

describe("SCHEMA_SQL", () => {
  it("declares the expected tables", () => {
    for (const table of ["users", "foods", "log_entries", "meal_plan_entries"]) {
      expect(SCHEMA_SQL).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
  });

  it("declares the expected indexes", () => {
    expect(SCHEMA_SQL).toContain("idx_log_date");
    expect(SCHEMA_SQL).toContain("idx_plan_user");
  });
});

describe("USER_COLUMN_MIGRATIONS", () => {
  it("is a non-empty array of ALTER TABLE statements", () => {
    expect(Array.isArray(USER_COLUMN_MIGRATIONS)).toBe(true);
    expect(USER_COLUMN_MIGRATIONS.length).toBeGreaterThanOrEqual(5);
    for (const stmt of USER_COLUMN_MIGRATIONS) {
      expect(stmt).toMatch(/^ALTER TABLE /);
    }
  });
});
