/**
 * db.ts: the real getDb() wiring over a mocked expo-sqlite handle. Verifies it
 * runs the schema, applies migrations (tolerating duplicate-column errors),
 * seeds foods once, and caches the handle across calls.
 */
const mockExecSync = jest.fn();
const mockRunSync = jest.fn();
// The seed-count probe reports an empty table by default so seeding runs.
const mockGetFirstSync = jest.fn(() => ({ count: 0 }));
const mockFakeDb = {
  execSync: mockExecSync,
  runSync: mockRunSync,
  getFirstSync: mockGetFirstSync,
};
const mockOpen = jest.fn((..._args: unknown[]) => mockFakeDb);

jest.mock("expo-sqlite", () => ({
  openDatabaseSync: (...args: unknown[]) => mockOpen(...args),
}));

describe("db.getDb", () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    mockGetFirstSync.mockReturnValue({ count: 0 });
    mockOpen.mockReturnValue(mockFakeDb);
  });

  it("opens, applies schema + migrations, seeds foods, and caches the handle", () => {
    // A migration may throw (column already exists) — must be swallowed.
    mockExecSync.mockImplementationOnce(() => {}); // SCHEMA_SQL
    mockExecSync.mockImplementationOnce(() => {
      throw new Error("duplicate column name");
    });

    const { getDb } = require("../db");
    const db1 = getDb();
    expect(mockOpen).toHaveBeenCalledWith("calorie.db");
    // Schema + at least one migration attempted.
    expect(mockExecSync.mock.calls.length).toBeGreaterThan(1);
    // Seeding ran (table was empty).
    expect(mockRunSync).toHaveBeenCalled();

    // Cached: a second call returns the same handle without re-opening.
    const db2 = getDb();
    expect(db2).toBe(db1);
    expect(mockOpen).toHaveBeenCalledTimes(1);
  });

  it("skips seeding when foods already exist", () => {
    mockGetFirstSync.mockReturnValue({ count: 24 });
    const { getDb } = require("../db");
    getDb();
    expect(mockRunSync).not.toHaveBeenCalled();
  });
});
