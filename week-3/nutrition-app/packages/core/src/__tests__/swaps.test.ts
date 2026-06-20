import { describe, it, expect, vi, afterEach } from "vitest";
import { suggestHealthyAlternatives, NutritionError } from "../nutrition";

function mockFetchOnce(body: unknown, ok = true, status = 200) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok,
      status,
      json: async () => body,
      text: async () => JSON.stringify(body),
    }))
  );
}

afterEach(() => vi.unstubAllGlobals());

const wrap = (text: string) => ({ candidates: [{ content: { parts: [{ text }] } }] });

describe("suggestHealthyAlternatives", () => {
  it("rejects without key", async () => {
    await expect(suggestHealthyAlternatives("", "summary")).rejects.toBeInstanceOf(NutritionError);
  });

  it("parses + filters suggestions", async () => {
    mockFetchOnce(
      wrap(
        JSON.stringify({
          suggestions: [
            { food: "Soda", alternative: "Sparkling water", reason: "Cuts sugar." },
            { food: "", alternative: "x", reason: "dropped" }, // filtered (no food)
          ],
        })
      )
    );
    const out = await suggestHealthyAlternatives("k", "summary");
    expect(out).toHaveLength(1);
    expect(out[0].alternative).toBe("Sparkling water");
  });

  it("throws on non-ok response", async () => {
    mockFetchOnce({ error: "nope" }, false, 500);
    await expect(suggestHealthyAlternatives("k", "s")).rejects.toBeInstanceOf(NutritionError);
  });

  it("throws on empty text", async () => {
    mockFetchOnce(wrap(""));
    await expect(suggestHealthyAlternatives("k", "s")).rejects.toThrow(/empty/);
  });

  it("throws on invalid JSON", async () => {
    mockFetchOnce(wrap("not json"));
    await expect(suggestHealthyAlternatives("k", "s")).rejects.toThrow(/parse/);
  });

  it("wraps network errors in a generic message", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    await expect(suggestHealthyAlternatives("k", "s")).rejects.toThrow(
      /reach the AI service/i
    );
  });
});
