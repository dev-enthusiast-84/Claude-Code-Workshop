import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { useTempDb } from "../helpers/db";

const temp = useTempDb();

vi.mock("next/headers", () => import("../helpers/cookies"));

const lookupBarcode = vi.fn();
vi.mock("@calorie/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@calorie/core")>();
  return {
    ...actual,
    lookupBarcode: (...a: unknown[]) => lookupBarcode(...a),
  };
});

let session: typeof import("@/lib/session");
let authDb: typeof import("@/lib/auth-db");
let jarMod: typeof import("../helpers/cookies");
let barcode: typeof import("@/app/api/barcode/route");
let history: typeof import("@/app/api/history/route");
let core: typeof import("@calorie/core");

let userId: string;

function req(url: string): Request {
  return new Request(url, { method: "GET" });
}

beforeAll(async () => {
  session = await import("@/lib/session");
  authDb = await import("@/lib/auth-db");
  jarMod = await import("../helpers/cookies");
  core = await import("@calorie/core");
  barcode = await import("@/app/api/barcode/route");
  history = await import("@/app/api/history/route");
  userId = authDb.createUser({
    email: "bc@example.com",
    password: "password12",
    provider: "email",
  }).id;
});

beforeEach(() => lookupBarcode.mockReset());
afterAll(() => temp.cleanup());
afterEach(() => jarMod.cookieJar.clearAll());

function signIn() {
  session.setSession(userId);
}

describe("GET /api/barcode", () => {
  it("401 when unauthenticated", async () => {
    expect((await barcode.GET(req("http://t/api/barcode?code=1"))).status).toBe(
      401
    );
  });

  it("returns the looked-up item", async () => {
    signIn();
    lookupBarcode.mockResolvedValue({ name: "Soda", servingSize: "1 can" });
    const res = await barcode.GET(req("http://t/api/barcode?code=0123456789012"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.item.name).toBe("Soda");
    expect(lookupBarcode).toHaveBeenCalledWith("0123456789012");
  });

  it("returns null item with no code param", async () => {
    signIn();
    lookupBarcode.mockResolvedValue(null);
    const res = await barcode.GET(req("http://t/api/barcode"));
    expect(res.status).toBe(200);
    expect((await res.json()).item).toBeNull();
    expect(lookupBarcode).toHaveBeenCalledWith("");
  });

  it("maps a NutritionError to its status", async () => {
    signIn();
    lookupBarcode.mockImplementationOnce(async () => {
      throw new core.NutritionError("Upstream broke", 503);
    });
    const res = await barcode.GET(req("http://t/api/barcode?code=1"));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("Upstream broke");
  });

  it("defaults NutritionError status to 502 when unset", async () => {
    signIn();
    lookupBarcode.mockImplementationOnce(async () => {
      throw new core.NutritionError("No status");
    });
    const res = await barcode.GET(req("http://t/api/barcode?code=1"));
    expect(res.status).toBe(502);
  });

  it("maps a generic Error to 500", async () => {
    signIn();
    lookupBarcode.mockImplementationOnce(async () => {
      throw new Error("kaboom");
    });
    const res = await barcode.GET(req("http://t/api/barcode?code=1"));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("kaboom");
  });

  it("maps a non-Error throw to a generic 500 message", async () => {
    signIn();
    lookupBarcode.mockImplementationOnce(async () => {
      throw "string failure";
    });
    const res = await barcode.GET(req("http://t/api/barcode?code=1"));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Barcode lookup failed.");
  });
});

describe("GET /api/history", () => {
  it("401 when unauthenticated", async () => {
    expect(
      (await history.GET(req("http://t/api/history?from=a&to=b"))).status
    ).toBe(401);
  });

  it("400 when from/to are missing", async () => {
    signIn();
    expect((await history.GET(req("http://t/api/history?from=a"))).status).toBe(
      400
    );
    expect((await history.GET(req("http://t/api/history?to=b"))).status).toBe(
      400
    );
  });

  it("returns a summary array for a valid range", async () => {
    signIn();
    const res = await history.GET(
      req("http://t/api/history?from=2026-06-01&to=2026-06-07")
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.summary)).toBe(true);
  });
});
