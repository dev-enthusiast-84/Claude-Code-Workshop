/**
 * AuthContext: exercises the provider's callbacks (signUp/verify/login/oauth/
 * guest/logout/refresh) and the session restore on mount. authStore and
 * useGoogleAuth are mocked so we test the context wiring, not the data layer.
 */
import { render, act, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";
import type { PublicUser } from "@calorie/core";
import { AuthProvider, useAuth } from "../AuthContext";

jest.mock("../authStore", () => ({
  loadSession: jest.fn(),
  signUp: jest.fn(),
  verify: jest.fn(),
  resend: jest.fn(),
  login: jest.fn(),
  continueAsGuest: jest.fn(),
  signInWithOAuth: jest.fn(),
  logout: jest.fn(),
  refreshSession: jest.fn(),
}));

const mockGoogleSignIn = jest.fn();
jest.mock("../useGoogleAuth", () => ({
  useGoogleAuth: () => ({ signIn: mockGoogleSignIn, ready: true }),
  GOOGLE_CONFIGURED: true,
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const mockStore = jest.requireMock("../authStore") as Record<string, jest.Mock>;

const user = (over: Partial<PublicUser> = {}): PublicUser => ({
  id: "u1",
  email: "a@b.com",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2000,
  unitSystem: "metric",
  createdAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

// Capture the context value for direct invocation.
let ctx: ReturnType<typeof useAuth> | null = null;
function Probe() {
  ctx = useAuth();
  return <Text>{ctx.user ? ctx.user.email : "none"}</Text>;
}

function renderProvider() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  ctx = null;
  mockStore.loadSession.mockResolvedValue(null);
});

describe("AuthProvider", () => {
  it("restores a persisted session on mount and exposes googleConfigured", async () => {
    mockStore.loadSession.mockResolvedValue(user());
    const { getByText } = renderProvider();
    await waitFor(() => expect(getByText("a@b.com")).toBeTruthy());
    expect(ctx!.googleConfigured).toBe(true);
    expect(ctx!.loading).toBe(false);
  });

  it("forwards signUp and resend straight to the store", async () => {
    mockStore.signUp.mockResolvedValue({ email: "x@y.com" });
    mockStore.resend.mockResolvedValue({ devCode: "123456" });
    renderProvider();
    await waitFor(() => expect(ctx).not.toBeNull());

    await act(async () => {
      await ctx!.signUp({ email: "x@y.com", password: "password1" });
      await ctx!.resend("x@y.com");
    });
    expect(mockStore.signUp).toHaveBeenCalled();
    expect(mockStore.resend).toHaveBeenCalledWith("x@y.com");
  });

  it("verify and login set the user", async () => {
    mockStore.verify.mockResolvedValue(user({ email: "v@b.com" }));
    mockStore.login.mockResolvedValue(user({ email: "l@b.com" }));
    const { getByText } = renderProvider();
    await waitFor(() => expect(ctx).not.toBeNull());

    await act(async () => {
      await ctx!.verify("v@b.com", "123456");
    });
    expect(getByText("v@b.com")).toBeTruthy();

    await act(async () => {
      await ctx!.login("l@b.com", "password1");
    });
    expect(getByText("l@b.com")).toBeTruthy();
  });

  it("oauth('google') uses the Google hook; other providers go through the store", async () => {
    mockStore.signInWithOAuth.mockResolvedValue(user({ email: "apple@b.com" }));
    const { getByText } = renderProvider();
    await waitFor(() => expect(ctx).not.toBeNull());

    await act(async () => {
      await ctx!.oauth("google");
    });
    expect(mockGoogleSignIn).toHaveBeenCalledTimes(1);
    expect(mockStore.signInWithOAuth).not.toHaveBeenCalled();

    await act(async () => {
      await ctx!.oauth("apple");
    });
    expect(mockStore.signInWithOAuth).toHaveBeenCalledWith("apple");
    expect(getByText("apple@b.com")).toBeTruthy();
  });

  it("continueAsGuest sets the user; logout and refreshUser clear/refresh it", async () => {
    mockStore.continueAsGuest.mockResolvedValue(user({ email: "g@b.com" }));
    mockStore.logout.mockResolvedValue(undefined);
    mockStore.refreshSession.mockResolvedValue(null);
    const { getByText } = renderProvider();
    await waitFor(() => expect(ctx).not.toBeNull());

    await act(async () => {
      await ctx!.continueAsGuest();
    });
    expect(getByText("g@b.com")).toBeTruthy();

    await act(async () => {
      await ctx!.refreshUser();
    });
    expect(getByText("none")).toBeTruthy();

    mockStore.continueAsGuest.mockResolvedValue(user({ email: "g2@b.com" }));
    await act(async () => {
      await ctx!.continueAsGuest();
    });
    await act(async () => {
      await ctx!.logout();
    });
    expect(getByText("none")).toBeTruthy();
  });
});

describe("useAuth", () => {
  it("throws when used outside a provider", () => {
    const Bad = () => {
      useAuth();
      return null;
    };
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Bad />)).toThrow(/within an AuthProvider/i);
    spy.mockRestore();
  });
});
