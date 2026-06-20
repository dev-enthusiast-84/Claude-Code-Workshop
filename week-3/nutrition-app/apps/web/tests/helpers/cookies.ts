/**
 * In-memory cookie store standing in for Next's request-scoped cookie jar.
 * Used by tests to back a mocked `next/headers` `cookies()` so session.ts can
 * run its real sign/verify logic against a controllable store.
 */
export interface CookieRecord {
  name: string;
  value: string;
}

class MemoryCookies {
  private store = new Map<string, string>();

  get(name: string): CookieRecord | undefined {
    if (!this.store.has(name)) return undefined;
    return { name, value: this.store.get(name)! };
  }

  set(name: string, value: string, _options?: unknown): void {
    void _options;
    this.store.set(name, value);
  }

  delete(name: string): void {
    this.store.delete(name);
  }

  clearAll(): void {
    this.store.clear();
  }
}

/** The single store shared by the mocked `cookies()` for a test file. */
export const cookieJar = new MemoryCookies();

/** A function with the same shape as next/headers `cookies()`. */
export function cookies(): MemoryCookies {
  return cookieJar;
}
