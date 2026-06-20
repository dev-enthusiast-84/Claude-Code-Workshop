/**
 * Verify screen: shows the dev code, validates the 6-digit code, verifies and
 * routes home, resends a code, and surfaces errors. useAuth + the route params
 * are mocked.
 */
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import VerifyScreen from "../verify";

const mockAuth = { verify: jest.fn(), resend: jest.fn() };
jest.mock("@/lib/AuthContext", () => ({ useAuth: () => mockAuth }));

// Self-contained expo-router mock. router is a fresh jest-mocked object built in
// the factory (no out-of-scope refs); params come from a global the test sets.
jest.mock("expo-router", () => {
  const r = { replace: jest.fn(), push: jest.fn(), back: jest.fn() };
  return {
    router: r,
    useRouter: () => r,
    useLocalSearchParams: () =>
      (global as Record<string, unknown>).__verifyParams ?? {},
  };
});

function setParams(p: Record<string, string>) {
  (global as Record<string, unknown>).__verifyParams = p;
}

beforeEach(() => {
  jest.clearAllMocks();
  setParams({ email: "v@example.com", devCode: "654321" });
});

describe("VerifyScreen", () => {
  it("shows the forwarded dev code", () => {
    const { getByText } = render(<VerifyScreen />);
    expect(getByText("654321")).toBeTruthy();
    expect(getByText(/v@example.com/)).toBeTruthy();
  });

  it("rejects a non 6-digit code", async () => {
    const { getByText, getByLabelText } = render(<VerifyScreen />);
    fireEvent.changeText(getByLabelText("Verification code"), "12");
    fireEvent.press(getByText("Verify & continue"));
    await waitFor(() => expect(getByText("Enter the 6-digit code.")).toBeTruthy());
    expect(mockAuth.verify).not.toHaveBeenCalled();
  });

  it("verifies a valid code and routes home", async () => {
    mockAuth.verify.mockResolvedValue(undefined);
    const { getByText, getByLabelText } = render(<VerifyScreen />);
    fireEvent.changeText(getByLabelText("Verification code"), "654321");
    fireEvent.press(getByText("Verify & continue"));
    await waitFor(() =>
      expect(mockAuth.verify).toHaveBeenCalledWith("v@example.com", "654321")
    );
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("surfaces a verification error", async () => {
    mockAuth.verify.mockRejectedValue(new Error("This code has expired."));
    const { getByText, getByLabelText } = render(<VerifyScreen />);
    fireEvent.changeText(getByLabelText("Verification code"), "111111");
    fireEvent.press(getByText("Verify & continue"));
    await waitFor(() => expect(getByText("This code has expired.")).toBeTruthy());
  });

  it("resends a code and shows the new dev code (dev mode)", async () => {
    setParams({ email: "v@example.com" }); // no initial dev code
    mockAuth.resend.mockResolvedValue({ devCode: "999888" });
    const { getByText } = render(<VerifyScreen />);
    fireEvent.press(getByText("Resend code"));
    await waitFor(() => expect(getByText("999888")).toBeTruthy());
    expect(getByText("A new code was generated.")).toBeTruthy();
  });

  it("handles a resend error and the back-to-sign-in action", async () => {
    mockAuth.resend.mockRejectedValue(new Error("rate limited"));
    const { getByText } = render(<VerifyScreen />);
    fireEvent.press(getByText("Resend code"));
    await waitFor(() => expect(getByText("rate limited")).toBeTruthy());
    fireEvent.press(getByText("Back to sign in"));
    expect(router.replace).toHaveBeenCalledWith("/auth/login");
  });
});
