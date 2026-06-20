/**
 * Login screen, additional branches: unverified accounts route to verify, OAuth
 * routes home (and surfaces errors), and a guest-start failure surfaces an error.
 */
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import LoginScreen from "../login";

const mockAuth = {
  login: jest.fn(),
  oauth: jest.fn(),
  continueAsGuest: jest.fn(),
};
jest.mock("@/lib/AuthContext", () => ({ useAuth: () => mockAuth }));

beforeEach(() => jest.clearAllMocks());

describe("LoginScreen branches", () => {
  it("routes to verify when the account is not verified", async () => {
    mockAuth.login.mockRejectedValue(
      new Error("Please verify your email before signing in.")
    );
    const { getByText, getByPlaceholderText } = render(<LoginScreen />);
    fireEvent.changeText(getByPlaceholderText("you@example.com"), "u@example.com");
    fireEvent.changeText(getByPlaceholderText("Your password"), "password1");
    fireEvent.press(getByText("Sign in"));

    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({
        pathname: "/auth/verify",
        params: { email: "u@example.com" },
      })
    );
  });

  it("runs OAuth and routes home", async () => {
    mockAuth.oauth.mockResolvedValue(undefined);
    const { getByLabelText } = render(<LoginScreen />);
    fireEvent.press(getByLabelText("Continue with Google"));
    await waitFor(() => expect(mockAuth.oauth).toHaveBeenCalledWith("google"));
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("surfaces an OAuth error", async () => {
    mockAuth.oauth.mockRejectedValue(new Error("oauth boom"));
    const { getByLabelText, getByText } = render(<LoginScreen />);
    fireEvent.press(getByLabelText("Continue with Google"));
    await waitFor(() => expect(getByText("oauth boom")).toBeTruthy());
  });

  it("surfaces a guest-start error", async () => {
    mockAuth.continueAsGuest.mockRejectedValue(new Error("guest boom"));
    const { getByLabelText, getByText } = render(<LoginScreen />);
    fireEvent.press(getByLabelText("Continue as guest without an account"));
    await waitFor(() => expect(getByText("guest boom")).toBeTruthy());
  });
});
