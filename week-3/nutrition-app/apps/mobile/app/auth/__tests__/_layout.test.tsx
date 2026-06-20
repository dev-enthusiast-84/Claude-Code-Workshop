/**
 * Auth layout: a blank screen while loading, a Redirect home when already
 * signed in, and the auth Stack otherwise. useAuth is mocked.
 */
import { render } from "@testing-library/react-native";
import type { PublicUser } from "@calorie/core";
import AuthLayout from "../_layout";

const mockAuth: { user: PublicUser | null; loading: boolean } = {
  user: null,
  loading: false,
};
jest.mock("@/lib/AuthContext", () => ({ useAuth: () => mockAuth }));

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
  mockAuth.user = null;
  mockAuth.loading = false;
});

describe("AuthLayout", () => {
  it("renders a blank screen while loading", () => {
    mockAuth.loading = true;
    const { toJSON } = render(<AuthLayout />);
    expect(toJSON()).toBeTruthy();
  });

  it("redirects home when a session exists", () => {
    mockAuth.user = user;
    const { UNSAFE_getByType } = render(<AuthLayout />);
    expect(UNSAFE_getByType("Redirect" as never).props.href).toBe("/");
  });

  it("renders the auth stack (no redirect) when signed out", () => {
    const { UNSAFE_queryByType } = render(<AuthLayout />);
    // Not loading and no user -> the Stack renders, not a Redirect.
    expect(UNSAFE_queryByType("Redirect" as never)).toBeNull();
  });
});
