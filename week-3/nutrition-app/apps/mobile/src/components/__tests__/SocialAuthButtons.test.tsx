/**
 * SocialAuthButtons: Google always renders; the Apple button appears only on iOS
 * when Apple auth is available. Covers both branches + the press handlers.
 */
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { Platform } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";

const realOS = Platform.OS;
afterEach(() => {
  Object.defineProperty(Platform, "OS", { value: realOS, configurable: true });
  jest.clearAllMocks();
});
function setOS(os: string) {
  Object.defineProperty(Platform, "OS", { value: os, configurable: true });
}

describe("SocialAuthButtons", () => {
  it("renders only Google off iOS and fires onGoogle", () => {
    setOS("android");
    const onGoogle = jest.fn();
    const { getByLabelText, queryByLabelText } = render(
      <SocialAuthButtons busy={false} onGoogle={onGoogle} onApple={jest.fn()} />
    );
    fireEvent.press(getByLabelText("Continue with Google"));
    expect(onGoogle).toHaveBeenCalled();
    expect(queryByLabelText("Sign in with Apple")).toBeNull();
  });

  it("renders the Apple button on iOS when available and fires onApple", async () => {
    setOS("ios");
    (AppleAuthentication.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    const onApple = jest.fn();
    const { getByLabelText } = render(
      <SocialAuthButtons busy={false} onGoogle={jest.fn()} onApple={onApple} />
    );
    await waitFor(() =>
      expect(getByLabelText("Sign in with Apple")).toBeTruthy()
    );
    fireEvent.press(getByLabelText("Sign in with Apple"));
    expect(onApple).toHaveBeenCalled();
  });

  it("hides the Apple button when availability check rejects", async () => {
    setOS("ios");
    (AppleAuthentication.isAvailableAsync as jest.Mock).mockRejectedValue(
      new Error("nope")
    );
    const { queryByLabelText } = render(
      <SocialAuthButtons busy onGoogle={jest.fn()} onApple={jest.fn()} />
    );
    await waitFor(() =>
      expect(queryByLabelText("Sign in with Apple")).toBeNull()
    );
  });
});
