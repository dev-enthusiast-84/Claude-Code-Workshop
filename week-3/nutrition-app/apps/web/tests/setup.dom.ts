// jest-dom custom matchers (toBeInTheDocument, toHaveClass, etc.).
// Loaded for every test file but only meaningful in the jsdom env tests;
// importing it in node tests is harmless.
import "@testing-library/jest-dom/vitest";

// jsdom in this project doesn't ship a usable localStorage. Provide a tiny
// in-memory implementation so components that read/write theme prefs work.
if (typeof window !== "undefined") {
  if (
    !window.localStorage ||
    typeof window.localStorage.getItem !== "function"
  ) {
    const store = new Map<string, string>();
    const memoryStorage: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => void store.delete(k),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
    };
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: memoryStorage,
    });
  }
}
