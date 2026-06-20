import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AuthProvider as OAuthProviderType, PublicUser } from "@calorie/core";
import * as authStore from "./authStore";
import { useGoogleAuth, GOOGLE_CONFIGURED } from "./useGoogleAuth";

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  /** True if a Google OAuth client id is configured. */
  googleConfigured: boolean;
  signUp(input: {
    email: string;
    password: string;
    name?: string;
  }): Promise<authStore.SignUpResult>;
  verify(email: string, code: string): Promise<void>;
  resend(email: string): Promise<{ devCode?: string }>;
  login(email: string, password: string): Promise<void>;
  oauth(provider: Exclude<OAuthProviderType, "email">): Promise<void>;
  /** Start an anonymous guest session. */
  continueAsGuest(): Promise<void>;
  logout(): Promise<void>;
  /** Refresh the in-context user from storage (e.g. after a goal change). */
  refreshUser(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Google flow (hook-based); funnels its result back into context state.
  const google = useGoogleAuth(setUser);

  // Restore persisted session on mount.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const restored = await authStore.loadSession();
        if (active) setUser(restored);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const signUp = useCallback(authStore.signUp, []);

  const verify = useCallback(async (email: string, code: string) => {
    const u = await authStore.verify(email, code);
    setUser(u);
  }, []);

  const resend = useCallback(authStore.resend, []);

  const login = useCallback(async (email: string, password: string) => {
    const u = await authStore.login(email, password);
    setUser(u);
  }, []);

  const oauth = useCallback(
    async (provider: Exclude<OAuthProviderType, "email">) => {
      if (provider === "google") {
        await google.signIn();
        return;
      }
      const u = await authStore.signInWithOAuth(provider);
      setUser(u);
    },
    [google]
  );

  const continueAsGuest = useCallback(async () => {
    const u = await authStore.continueAsGuest();
    setUser(u);
  }, []);

  const logout = useCallback(async () => {
    await authStore.logout();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const u = await authStore.refreshSession();
    setUser(u);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      googleConfigured: GOOGLE_CONFIGURED,
      signUp,
      verify,
      resend,
      login,
      oauth,
      continueAsGuest,
      logout,
      refreshUser,
    }),
    [
      user,
      loading,
      signUp,
      verify,
      resend,
      login,
      oauth,
      continueAsGuest,
      logout,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider.");
  return ctx;
}
