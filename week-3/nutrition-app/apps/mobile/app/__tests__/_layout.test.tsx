/**
 * Root layout: shows the splash while fonts/session load, then the navigator;
 * the auth gate redirects signed-out users to /auth/login and signed-in users
 * out of the auth group. AuthContext + db are mocked; useFonts is mocked loaded
 * in jest.setup.
 */
import { render, waitFor } from "@testing-library/react-native";
import type { PublicUser } from "@calorie/core";

jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));

// Self-contained expo-router mock (avoid requireActual: the real module imports
// PNG nav assets jest can't parse). useSegments is driven per-test.
let mockSegments: string[] = [];
const mockRouter = { replace: jest.fn(), push: jest.fn(), back: jest.fn() };
jest.mock("expo-router", () => {
  const React = require("react");
  return {
    router: mockRouter,
    useRouter: () => mockRouter,
    useSegments: () => mockSegments,
    Stack: Object.assign(
      ({ children }: { children: React.ReactNode }) =>
        React.createElement(React.Fragment, null, children),
      { Screen: () => null }
    ),
  };
});

const mockAuth: { user: PublicUser | null; loading: boolean } = {
  user: null,
  loading: false,
};
jest.mock("@/lib/AuthContext", () => {
  const React = require("react");
  return {
    AuthProvider: ({ children }: { children: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    useAuth: () => mockAuth,
  };
});

import RootLayout from "../_layout";

const user: PublicUser = {
  id: "u1",
  email: "a@b.com",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2000,
  unitSystem: "metric",
  createdAt: "2026-01-01T00:00:00.000Z",
};

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.user = null;
  mockAuth.loading = false;
  mockSegments = [];
});

describe("RootLayout", () => {
  it("redirects a signed-out user to /auth/login", async () => {
    mockSegments = [];
    render(<RootLayout />);
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/auth/login")
    );
  });

  it("redirects a signed-in user out of the auth group", async () => {
    mockAuth.user = user;
    mockSegments = ["auth"];
    render(<RootLayout />);
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/"));
  });

  it("does not redirect while still loading", () => {
    mockAuth.loading = true;
    render(<RootLayout />);
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("renders the navigator stack for a signed-in user already inside the app", () => {
    mockAuth.user = user;
    mockSegments = [];
    render(<RootLayout />);
    // Already signed in and outside the auth group -> no redirect.
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });
});
