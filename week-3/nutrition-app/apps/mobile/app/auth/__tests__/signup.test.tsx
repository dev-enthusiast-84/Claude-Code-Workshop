/**
 * Signup screen: validation blocks submit; a valid signup routes to verify with
 * params; oauth routes home; errors surface. useAuth is mocked.
 */
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import SignupScreen from "../signup";

const mockAuth = { signUp: jest.fn(), oauth: jest.fn() };
jest.mock("@/lib/AuthContext", () => ({ useAuth: () => mockAuth }));

beforeEach(() => jest.clearAllMocks());

describe("SignupScreen", () => {
  it("validates and does not submit empty input", async () => {
    const { getByText } = render(<SignupScreen />);
    fireEvent.press(getByText("Create account"));
    await waitFor(() => expect(mockAuth.signUp).not.toHaveBeenCalled());
  });

  it("creates an account and routes to verify with the email + dev code", async () => {
    mockAuth.signUp.mockResolvedValue({ email: "new@example.com", devCode: "123456" });
    const { getByText, getByPlaceholderText } = render(<SignupScreen />);

    fireEvent.changeText(getByPlaceholderText("Alex Rivera"), "Alex");
    fireEvent.changeText(getByPlaceholderText("you@example.com"), "new@example.com");
    fireEvent.changeText(getByPlaceholderText("At least 8 characters"), "password1");
    fireEvent.press(getByText("Create account"));

    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({
        pathname: "/auth/verify",
        params: { email: "new@example.com", devCode: "123456" },
      })
    );
  });

  it("surfaces a signup error", async () => {
    mockAuth.signUp.mockRejectedValue(new Error("already exists"));
    const { getByText, getByPlaceholderText } = render(<SignupScreen />);
    fireEvent.changeText(getByPlaceholderText("you@example.com"), "dup@example.com");
    fireEvent.changeText(getByPlaceholderText("At least 8 characters"), "password1");
    fireEvent.press(getByText("Create account"));
    await waitFor(() => expect(getByText("already exists")).toBeTruthy());
  });

  it("runs OAuth and routes home", async () => {
    mockAuth.oauth.mockResolvedValue(undefined);
    const { getByLabelText } = render(<SignupScreen />);
    fireEvent.press(getByLabelText("Continue with Google"));
    await waitFor(() => expect(mockAuth.oauth).toHaveBeenCalledWith("google"));
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("surfaces an OAuth error", async () => {
    mockAuth.oauth.mockRejectedValue(new Error("oauth failed"));
    const { getByLabelText, getByText } = render(<SignupScreen />);
    fireEvent.press(getByLabelText("Continue with Google"));
    await waitFor(() => expect(getByText("oauth failed")).toBeTruthy());
  });
});
