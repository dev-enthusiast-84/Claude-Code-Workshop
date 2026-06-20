/**
 * Login screen: continue-as-guest invokes the auth context and navigates, and
 * a successful email login routes home. `useAuth` is mocked so the screen is
 * tested in isolation from the real session/provider.
 */
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import LoginScreen from "../login";

// `mock`-prefixed so jest's hoisting allows the factory to reference them.
const mockAuth = {
  login: jest.fn(),
  oauth: jest.fn(),
  continueAsGuest: jest.fn(),
};

jest.mock("@/lib/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

const { login, oauth, continueAsGuest } = mockAuth;
void oauth;

beforeEach(() => {
  jest.clearAllMocks();
});

describe("LoginScreen", () => {
  it("calls continueAsGuest from the auth context and navigates home", async () => {
    continueAsGuest.mockResolvedValue(undefined);
    const { getByLabelText } = render(<LoginScreen />);

    fireEvent.press(getByLabelText("Continue as guest without an account"));

    await waitFor(() => expect(continueAsGuest).toHaveBeenCalledTimes(1));
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("validates the form and does not call login when fields are empty", async () => {
    const { getByText } = render(<LoginScreen />);
    fireEvent.press(getByText("Sign in"));
    await waitFor(() => expect(getByText("Email is required.")).toBeTruthy());
    expect(getByText("Password is required.")).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it("logs in with valid credentials and routes home", async () => {
    login.mockResolvedValue(undefined);
    const { getByText, getByPlaceholderText } = render(<LoginScreen />);

    fireEvent.changeText(getByPlaceholderText("you@example.com"), "user@example.com");
    fireEvent.changeText(getByPlaceholderText("Your password"), "password1");
    fireEvent.press(getByText("Sign in"));

    await waitFor(() => expect(login).toHaveBeenCalledWith("user@example.com", "password1"));
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("surfaces a login error message", async () => {
    login.mockRejectedValue(new Error("Incorrect email or password."));
    const { getByText, getByPlaceholderText } = render(<LoginScreen />);

    fireEvent.changeText(getByPlaceholderText("you@example.com"), "user@example.com");
    fireEvent.changeText(getByPlaceholderText("Your password"), "password1");
    fireEvent.press(getByText("Sign in"));

    await waitFor(() => expect(getByText("Incorrect email or password.")).toBeTruthy());
  });
});
