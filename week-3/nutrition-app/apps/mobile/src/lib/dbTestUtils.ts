/**
 * Test helper: expose the in-memory db mock's reset/inspect helpers from the
 * SAME module instance the code under test sees.
 *
 * Importing "./__mocks__/db" directly registers a *different* module instance
 * than the one `jest.mock("./db")` injects, so its store would not reflect
 * writes made by auth-db / nativeStorage. Resolving through "./db" (which jest
 * redirects to the manual mock) guarantees a single shared instance.
 *
 * Each consuming test file must call `jest.mock("./db")` (or "../db") itself.
 */
// eslint-disable-next-line @typescript-eslint/no-var-requires
const mocked = require("./db") as typeof import("./__mocks__/db");

export const __resetDb = mocked.__resetDb;
export const __store = mocked.__store;
