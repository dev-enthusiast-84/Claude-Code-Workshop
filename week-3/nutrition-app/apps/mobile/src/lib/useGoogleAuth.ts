import { useCallback } from "react";
import * as WebBrowser from "expo-web-browser";
import * as Google from "expo-auth-session/providers/Google";
import { completeGoogleSignIn } from "./authStore";
import type { PublicUser } from "@calorie/core";

// Required so the auth popup/redirect can hand control back to the app.
WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;

/** True when at least one Google OAuth client id is configured via env. */
export const GOOGLE_CONFIGURED = Boolean(
  WEB_CLIENT_ID || IOS_CLIENT_ID || ANDROID_CLIENT_ID
);

/**
 * Drives the Google OAuth flow. `expo-auth-session`'s Google provider is a hook
 * (it needs React state), so it lives here and the result is funneled through
 * `completeGoogleSignIn` in authStore.
 *
 * Returns `signIn()` which resolves with the signed-in user, or rejects with a
 * friendly error (including when Google isn't configured).
 */
export function useGoogleAuth(
  onUser: (user: PublicUser) => void
): { signIn: () => Promise<void>; ready: boolean } {
  const [request, , promptAsync] = Google.useAuthRequest({
    clientId: WEB_CLIENT_ID,
    iosClientId: IOS_CLIENT_ID,
    androidClientId: ANDROID_CLIENT_ID,
  });

  const signIn = useCallback(async () => {
    if (!GOOGLE_CONFIGURED) {
      throw new Error(
        "Google sign-in isn't configured. Set EXPO_PUBLIC_GOOGLE_CLIENT_ID."
      );
    }
    const result = await promptAsync();
    if (result.type === "cancel" || result.type === "dismiss") {
      // User backed out — not an error.
      return;
    }
    if (result.type !== "success") {
      throw new Error("Google sign-in failed. Please try again.");
    }
    const accessToken = result.authentication?.accessToken;
    if (!accessToken) {
      throw new Error("Google sign-in didn't return an access token.");
    }
    const user = await completeGoogleSignIn(accessToken);
    onUser(user);
  }, [promptAsync, onUser]);

  return { signIn, ready: GOOGLE_CONFIGURED && request !== null };
}
