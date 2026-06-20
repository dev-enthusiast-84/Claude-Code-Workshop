import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider, useAuth } from "@/components/auth/AuthProvider";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Probe() {
  const { user, loading, refresh, logout } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="user">{user ? user.email : "none"}</span>
      <button onClick={() => void refresh()}>refresh</button>
      <button onClick={() => void logout()}>logout</button>
    </div>
  );
}

describe("AuthProvider", () => {
  it("throws when useAuth is used outside the provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    function Bad() {
      useAuth();
      return null;
    }
    expect(() => render(<Bad />)).toThrow(/within <AuthProvider>/);
    spy.mockRestore();
  });

  it("loads the current user on mount", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      json: async () => ({ user: { email: "a@b.c" } }),
    }) as unknown as typeof fetch;
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    await waitFor(() =>
      expect(screen.getByTestId("user").textContent).toBe("a@b.c")
    );
    expect(screen.getByTestId("loading").textContent).toBe("false");
  });

  it("falls back to null on a fetch error", async () => {
    global.fetch = vi
      .fn()
      .mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    await waitFor(() =>
      expect(screen.getByTestId("loading").textContent).toBe("false")
    );
    expect(screen.getByTestId("user").textContent).toBe("none");
  });

  it("defaults to null when the body has no user field", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      json: async () => ({}),
    }) as unknown as typeof fetch;
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    await waitFor(() =>
      expect(screen.getByTestId("user").textContent).toBe("none")
    );
  });

  it("logout posts and then refreshes", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ json: async () => ({ user: { email: "a@b.c" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({}) }) // logout POST
      .mockResolvedValueOnce({ json: async () => ({ user: null }) }); // refresh
    global.fetch = fetchMock as unknown as typeof fetch;
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    await waitFor(() =>
      expect(screen.getByTestId("user").textContent).toBe("a@b.c")
    );
    await userEvent.click(screen.getByText("logout"));
    await waitFor(() =>
      expect(screen.getByTestId("user").textContent).toBe("none")
    );
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/logout", {
      method: "POST",
    });
  });
});
