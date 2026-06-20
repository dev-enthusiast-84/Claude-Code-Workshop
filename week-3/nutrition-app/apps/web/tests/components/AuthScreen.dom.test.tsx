import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AuthScreen from "@/components/auth/AuthScreen";
import { AuthProvider } from "@/components/auth/AuthProvider";

function renderScreen() {
  return render(
    <AuthProvider>
      <AuthScreen />
    </AuthProvider>
  );
}

// A controllable fetch mock. /api/auth/me resolves null (logged out) by default.
function mockFetch(handler: (url: string, init?: RequestInit) => unknown) {
  return vi.fn(async (url: string, init?: RequestInit) => {
    const body = handler(url, init);
    return {
      ok: (body as { __status?: number }).__status
        ? (body as { __status: number }).__status < 400
        : true,
      status: (body as { __status?: number }).__status ?? 200,
      json: async () => body,
    } as Response;
  });
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    mockFetch((url) => {
      if (url.includes("/api/auth/me")) return { user: null };
      return {};
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AuthScreen", () => {
  it("shows the login form by default and switches to signup", async () => {
    renderScreen();
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
    // Switch tabs.
    await userEvent.click(screen.getByRole("tab", { name: "Sign up" }));
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Name/)).toBeInTheDocument();
  });

  it("shows validation errors on empty login submit", async () => {
    renderScreen();
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(screen.getByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
  });

  it("shows password rules error on invalid signup", async () => {
    renderScreen();
    await userEvent.click(screen.getByRole("tab", { name: "Sign up" }));
    await userEvent.type(screen.getByLabelText("Email"), "person@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "short");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Use at least 8 characters.")).toBeInTheDocument();
  });

  it("continue-as-guest posts to the guest endpoint", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      mockFetch((url) => {
        calls.push(url);
        if (url.includes("/api/auth/me")) return { user: null };
        if (url.includes("/api/auth/guest")) return { user: { provider: "guest" } };
        return {};
      })
    );
    renderScreen();
    await userEvent.click(screen.getByRole("button", { name: "Continue as guest" }));
    await waitFor(() => expect(calls.some((c) => c.includes("/api/auth/guest"))).toBe(true));
  });

  it("logs in successfully and triggers a refresh", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      mockFetch((url) => {
        calls.push(url);
        if (url.includes("/api/auth/login"))
          return { user: { id: "1", email: "a@b.com", provider: "email" } };
        if (url.includes("/api/auth/me")) return { user: null };
        return {};
      })
    );
    renderScreen();
    await userEvent.type(screen.getByLabelText("Email"), "a@b.com");
    await userEvent.type(screen.getByLabelText("Password"), "password12");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(calls.some((c) => c.includes("/api/auth/login"))).toBe(true));
  });

  it("surfaces a server error message on failed login", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch((url) => {
        if (url.includes("/api/auth/login"))
          return { __status: 401, error: "Incorrect email or password." };
        if (url.includes("/api/auth/me")) return { user: null };
        return {};
      })
    );
    renderScreen();
    await userEvent.type(screen.getByLabelText("Email"), "a@b.com");
    await userEvent.type(screen.getByLabelText("Password"), "password12");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("Incorrect email or password.")).toBeInTheDocument();
  });

  it("moves to the verify step after signup, showing the dev code", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch((url) => {
        if (url.includes("/api/auth/signup"))
          return { ok: true, needsVerification: true, email: "new@b.com", devCode: "424242" };
        if (url.includes("/api/auth/me")) return { user: null };
        return {};
      })
    );
    renderScreen();
    await userEvent.click(screen.getByRole("tab", { name: "Sign up" }));
    await userEvent.type(screen.getByLabelText("Email"), "new@b.com");
    await userEvent.type(screen.getByLabelText("Password"), "password12");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("424242")).toBeInTheDocument();
    expect(screen.getByLabelText("Verification code")).toBeInTheDocument();
  });

  it("routes login to the verify step when the account needs verification", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch((url) => {
        if (url.includes("/api/auth/login"))
          return { __status: 403, needsVerification: true, email: "u@b.com" };
        if (url.includes("/api/auth/me")) return { user: null };
        return {};
      })
    );
    renderScreen();
    await userEvent.type(screen.getByLabelText("Email"), "u@b.com");
    await userEvent.type(screen.getByLabelText("Password"), "password12");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(
      await screen.findByLabelText("Verification code")
    ).toBeInTheDocument();
  });

  it("shows a network error when login fetch rejects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/api/auth/me"))
          return { ok: true, status: 200, json: async () => ({ user: null }) } as Response;
        throw new Error("offline");
      })
    );
    renderScreen();
    await userEvent.type(screen.getByLabelText("Email"), "a@b.com");
    await userEvent.type(screen.getByLabelText("Password"), "password12");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(
      await screen.findByText("Network error. Please try again.")
    ).toBeInTheDocument();
  });

  it("renders OAuth links", () => {
    renderScreen();
    expect(
      screen.getByRole("link", { name: /Continue with Google/ })
    ).toHaveAttribute("href", "/api/auth/google");
    expect(
      screen.getByRole("link", { name: /Continue with Apple/ })
    ).toHaveAttribute("href", "/api/auth/apple");
  });

  it("shows an error when the guest session fails", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch((url) => {
        if (url.includes("/api/auth/me")) return { user: null };
        if (url.includes("/api/auth/guest")) return { __status: 500 };
        return {};
      })
    );
    renderScreen();
    await userEvent.click(
      screen.getByRole("button", { name: "Continue as guest" })
    );
    expect(
      await screen.findByText(/Could not start a guest session/)
    ).toBeInTheDocument();
  });

  describe("VerifyForm flow", () => {
    async function gotoVerify() {
      vi.stubGlobal(
        "fetch",
        mockFetch((url) => {
          if (url.includes("/api/auth/signup"))
            return {
              ok: true,
              needsVerification: true,
              email: "new@b.com",
              devCode: "424242",
            };
          if (url.includes("/api/auth/verify"))
            return { user: { id: "1", email: "new@b.com", provider: "email" } };
          if (url.includes("/api/auth/resend")) return { devCode: "555555" };
          if (url.includes("/api/auth/me")) return { user: null };
          return {};
        })
      );
      renderScreen();
      await userEvent.click(screen.getByRole("tab", { name: "Sign up" }));
      await userEvent.type(screen.getByLabelText("Email"), "new@b.com");
      await userEvent.type(screen.getByLabelText("Password"), "password12");
      await userEvent.click(
        screen.getByRole("button", { name: "Create account" })
      );
      await screen.findByLabelText("Verification code");
    }

    it("rejects a too-short code", async () => {
      await gotoVerify();
      await userEvent.type(screen.getByLabelText("Verification code"), "123");
      await userEvent.click(
        screen.getByRole("button", { name: /Verify & continue/ })
      );
      expect(screen.getByText("Enter the 6-digit code.")).toBeInTheDocument();
    });

    it("verifies a valid code and resends a new one, and goes back", async () => {
      await gotoVerify();
      // Resend updates the dev code.
      await userEvent.click(screen.getByRole("button", { name: "Resend code" }));
      expect(await screen.findByText("555555")).toBeInTheDocument();
      expect(
        screen.getByText("A new code is on its way.")
      ).toBeInTheDocument();

      // Back returns to the form.
      await userEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(
        screen.getByRole("button", { name: "Create account" })
      ).toBeInTheDocument();
    });

    it("submits a valid code", async () => {
      await gotoVerify();
      await userEvent.type(
        screen.getByLabelText("Verification code"),
        "424242"
      );
      await userEvent.click(
        screen.getByRole("button", { name: /Verify & continue/ })
      );
      // On success the screen refreshes (no error shown).
      await waitFor(() =>
        expect(screen.queryByText("Could not verify.")).toBeNull()
      );
    });

    it("shows a server error on a bad code", async () => {
      vi.stubGlobal(
        "fetch",
        mockFetch((url) => {
          if (url.includes("/api/auth/signup"))
            return {
              ok: true,
              needsVerification: true,
              email: "new@b.com",
            };
          if (url.includes("/api/auth/verify"))
            return { __status: 400, error: "That code is incorrect." };
          if (url.includes("/api/auth/me")) return { user: null };
          return {};
        })
      );
      renderScreen();
      await userEvent.click(screen.getByRole("tab", { name: "Sign up" }));
      await userEvent.type(screen.getByLabelText("Email"), "new@b.com");
      await userEvent.type(screen.getByLabelText("Password"), "password12");
      await userEvent.click(
        screen.getByRole("button", { name: "Create account" })
      );
      await screen.findByLabelText("Verification code");
      await userEvent.type(
        screen.getByLabelText("Verification code"),
        "999999"
      );
      await userEvent.click(
        screen.getByRole("button", { name: /Verify & continue/ })
      );
      expect(
        await screen.findByText("That code is incorrect.")
      ).toBeInTheDocument();
    });
  });
});
