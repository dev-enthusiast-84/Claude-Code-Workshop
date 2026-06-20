import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PublicUser } from "@calorie/core";

const logout = vi.fn().mockResolvedValue(undefined);
const refresh = vi.fn().mockResolvedValue(undefined);
let currentUser: PublicUser | null = null;

vi.mock("@/components/auth/AuthProvider", () => ({
  useAuth: () => ({ user: currentUser, loading: false, refresh, logout }),
}));

// Avoid pulling the full SettingsPanel (covered separately); stub it.
vi.mock("@/components/SettingsPanel", () => ({
  default: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Settings stub">
      <button onClick={onClose}>close settings</button>
    </div>
  ),
}));

import Header from "@/components/Header";
import AccountMenu from "@/components/auth/AccountMenu";

const guest: PublicUser = {
  id: "g1",
  email: "guest-1@local",
  provider: "guest",
  emailVerified: true,
  dailyCalorieGoal: 2000,
  createdAt: new Date().toISOString(),
};

const member: PublicUser = {
  id: "u1",
  email: "jordan@example.com",
  name: "Jordan",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2200,
  createdAt: new Date().toISOString(),
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  currentUser = null;
});

describe("Header", () => {
  it("shows guest CTA and exit, firing upgrade and logout", async () => {
    currentUser = guest;
    const onUpgrade = vi.fn();
    render(<Header onUpgrade={onUpgrade} />);
    expect(screen.getByText("NutriTrack")).toBeInTheDocument();
    expect(screen.getByText("Guest")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: /Create account|Sign up/ })
    );
    expect(onUpgrade).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Exit" }));
    expect(logout).toHaveBeenCalled();
  });

  it("shows the account menu for a signed-in member", () => {
    currentUser = member;
    render(<Header />);
    // AccountMenu renders the initial avatar button.
    expect(screen.getByTitle("jordan@example.com")).toBeInTheDocument();
  });
});

describe("AccountMenu", () => {
  it("renders nothing without a user", () => {
    currentUser = null;
    const { container } = render(<AccountMenu />);
    expect(container.firstChild).toBeNull();
  });

  it("opens the menu, opens settings, and logs out", async () => {
    currentUser = member;
    render(<AccountMenu />);
    const avatar = screen.getByTitle(member.email);
    expect(avatar.textContent).toBe("J");

    await userEvent.click(avatar);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByText("Jordan")).toBeInTheDocument();
    expect(screen.getByText("email account")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: /Profile & settings/ })
    );
    expect(
      screen.getByRole("dialog", { name: "Settings stub" })
    ).toBeInTheDocument();
    await userEvent.click(screen.getByText("close settings"));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Settings stub" })
      ).toBeNull()
    );

    // Reopen and log out.
    await userEvent.click(avatar);
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(logout).toHaveBeenCalled();
  });

  it("closes when clicking outside", async () => {
    currentUser = member;
    render(
      <div>
        <AccountMenu />
        <button>outside</button>
      </div>
    );
    await userEvent.click(screen.getByTitle(member.email));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await userEvent.click(screen.getByText("outside"));
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("uses the email initial when there is no name", async () => {
    currentUser = { ...member, name: undefined };
    render(<AccountMenu />);
    expect(screen.getByTitle(member.email).textContent).toBe(
      "J"
    );
  });
});
