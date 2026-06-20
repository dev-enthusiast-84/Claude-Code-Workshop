import { describe, it, expect, afterEach, vi } from "vitest";
import { genId } from "../ids";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const originalCrypto = globalThis.crypto;

afterEach(() => {
  Object.defineProperty(globalThis, "crypto", {
    value: originalCrypto,
    configurable: true,
    writable: true,
  });
  vi.restoreAllMocks();
});

describe("genId", () => {
  it("uses crypto.randomUUID when available", () => {
    const fixed = "12345678-1234-4234-8234-123456789abc";
    Object.defineProperty(globalThis, "crypto", {
      value: { randomUUID: () => fixed },
      configurable: true,
      writable: true,
    });
    expect(genId()).toBe(fixed);
  });

  it("falls back to Math.random when crypto is unavailable", () => {
    Object.defineProperty(globalThis, "crypto", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    const id = genId();
    expect(id).toMatch(UUID_V4);
  });

  it("falls back when crypto exists but randomUUID is not a function", () => {
    Object.defineProperty(globalThis, "crypto", {
      value: {},
      configurable: true,
      writable: true,
    });
    const id = genId();
    expect(id).toMatch(UUID_V4);
  });
});
