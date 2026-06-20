import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  ThemeProvider,
  ThemeScript,
  useTheme,
} from "@/components/ThemeProvider";

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.classList.remove("light", "dark");
});

function Probe() {
  const { preference, resolved, setPreference } = useTheme();
  return (
    <div>
      <span data-testid="pref">{preference}</span>
      <span data-testid="resolved">{resolved}</span>
      <button onClick={() => setPreference("dark")}>dark</button>
      <button onClick={() => setPreference("system")}>system</button>
      <button onClick={() => setPreference("light")}>light</button>
    </div>
  );
}

function mockMatchMedia(matches: boolean) {
  const listeners: Array<() => void> = [];
  const mql = {
    matches,
    media: "(prefers-color-scheme: dark)",
    addEventListener: (_: string, cb: () => void) => listeners.push(cb),
    removeEventListener: vi.fn(),
    dispatch: () => listeners.forEach((l) => l()),
  };
  window.matchMedia = vi.fn().mockReturnValue(mql) as unknown as typeof window.matchMedia;
  return mql;
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    mockMatchMedia(false);
  });

  it("useTheme throws outside a provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/within a ThemeProvider/);
    spy.mockRestore();
  });

  it("defaults to light and applies the html class", () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    expect(screen.getByTestId("pref").textContent).toBe("light");
    expect(document.documentElement.classList.contains("light")).toBe(true);
  });

  it("hydrates a stored preference", () => {
    localStorage.setItem("nutritrack-theme", "dark");
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    expect(screen.getByTestId("resolved").textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("setPreference persists and applies dark", async () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    await userEvent.click(screen.getByText("dark"));
    expect(localStorage.getItem("nutritrack-theme")).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("system preference resolves from matchMedia and tracks changes", async () => {
    const mql = mockMatchMedia(true);
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    await userEvent.click(screen.getByText("system"));
    expect(screen.getByTestId("resolved").textContent).toBe("dark");
    // Simulate OS flipping to light.
    mql.matches = false;
    act(() => mql.dispatch());
    expect(screen.getByTestId("resolved").textContent).toBe("light");
  });

  it("ignores localStorage failures on write", async () => {
    const setItem = vi
      .spyOn(window.localStorage, "setItem")
      .mockImplementation(() => {
        throw new Error("nope");
      });
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    await userEvent.click(screen.getByText("dark"));
    expect(screen.getByTestId("pref").textContent).toBe("dark");
    setItem.mockRestore();
  });

  it("ThemeScript renders an inline script", () => {
    const { container } = render(<ThemeScript />);
    expect(container.querySelector("script")).toBeTruthy();
    expect(container.querySelector("script")!.innerHTML).toContain(
      "nutritrack-theme"
    );
  });
});
