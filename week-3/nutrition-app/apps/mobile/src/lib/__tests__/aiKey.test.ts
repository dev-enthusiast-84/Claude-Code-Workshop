/**
 * aiKey: reads the Gemini key. `babel-preset-expo` inlines EXPO_PUBLIC_* at
 * transform time, so the key is the fixed test value set in jest.config.js;
 * runtime env mutation can't change it. We assert the configured path here.
 */
import { getGeminiKey, hasGeminiKey } from "../aiKey";

describe("aiKey", () => {
  it("returns the configured key", () => {
    expect(getGeminiKey()).toBe("test-gemini-key");
  });

  it("reports a key is present when configured (non-empty after trim)", () => {
    expect(hasGeminiKey()).toBe(true);
  });
});
