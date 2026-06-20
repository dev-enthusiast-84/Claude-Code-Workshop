/**
 * useGoogleAuth: drives the Google OAuth hook. The Google provider's promptAsync
 * result and completeGoogleSignIn are mocked so every branch of signIn() runs.
 *
 * Note: GOOGLE_CONFIGURED is inlined by babel from the fixed test env (set in
 * jest.config.js), so the "not configured" guard branch is device/env-only and
 * is not exercised here.
 */
import { renderHook } from "@testing-library/react-native";

const mockPromptAsync = jest.fn();
const mockComplete = jest.fn();

jest.mock("expo-auth-session/providers/Google", () => ({
  useAuthRequest: jest.fn(() => [{ id: "req" }, null, mockPromptAsync]),
}));
jest.mock("../authStore", () => ({
  completeGoogleSignIn: (...a: unknown[]) => mockComplete(...a),
}));

import { useGoogleAuth, GOOGLE_CONFIGURED } from "../useGoogleAuth";

afterEach(() => jest.clearAllMocks());

describe("useGoogleAuth", () => {
  it("is configured and ready (test env supplies a client id)", () => {
    expect(GOOGLE_CONFIGURED).toBe(true);
    const { result } = renderHook(() => useGoogleAuth(jest.fn()));
    expect(result.current.ready).toBe(true);
  });

  it("completes sign-in on a successful prompt with an access token", async () => {
    mockPromptAsync.mockResolvedValue({
      type: "success",
      authentication: { accessToken: "tok-1" },
    });
    mockComplete.mockResolvedValue({ id: "u1" });
    const onUser = jest.fn();
    const { result } = renderHook(() => useGoogleAuth(onUser));

    await result.current.signIn();
    expect(mockComplete).toHaveBeenCalledWith("tok-1");
    expect(onUser).toHaveBeenCalledWith({ id: "u1" });
  });

  it("returns quietly when the user cancels or dismisses", async () => {
    mockPromptAsync.mockResolvedValue({ type: "cancel" });
    const onUser = jest.fn();
    const { result } = renderHook(() => useGoogleAuth(onUser));
    await expect(result.current.signIn()).resolves.toBeUndefined();
    expect(onUser).not.toHaveBeenCalled();

    mockPromptAsync.mockResolvedValue({ type: "dismiss" });
    await expect(result.current.signIn()).resolves.toBeUndefined();
  });

  it("throws on a non-success, non-cancel result", async () => {
    mockPromptAsync.mockResolvedValue({ type: "error" });
    const { result } = renderHook(() => useGoogleAuth(jest.fn()));
    await expect(result.current.signIn()).rejects.toThrow(/failed/i);
  });

  it("throws when no access token is returned", async () => {
    mockPromptAsync.mockResolvedValue({ type: "success", authentication: null });
    const { result } = renderHook(() => useGoogleAuth(jest.fn()));
    await expect(result.current.signIn()).rejects.toThrow(/access token/i);
  });
});
