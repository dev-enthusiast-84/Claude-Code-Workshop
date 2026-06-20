import { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Link, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { checkEmail, checkPassword } from "@calorie/core";
import { useAuth } from "@/lib/AuthContext";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";
import { Button, Card, Field } from "@/components/ui";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, oauth, continueAsGuest } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {}
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleLogin = useCallback(async () => {
    setFormError(null);
    const e = checkEmail(email);
    const p = password ? { ok: true } : { ok: false, message: "Password is required." };
    const nextErrors = {
      email: e.ok ? undefined : e.message,
      password: p.ok ? undefined : p.message,
    };
    setErrors(nextErrors);
    if (!e.ok || !p.ok) return;

    setBusy(true);
    try {
      await login(email, password);
      router.replace("/");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sign in failed.";
      // If the account isn't verified, route to the verify step.
      if (/verify your email/i.test(message)) {
        router.push({ pathname: "/auth/verify", params: { email } });
        return;
      }
      setFormError(message);
    } finally {
      setBusy(false);
    }
  }, [email, password, login]);

  const runGuest = useCallback(async () => {
    setFormError(null);
    setBusy(true);
    try {
      await continueAsGuest();
      router.replace("/");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Couldn't start a guest session."
      );
    } finally {
      setBusy(false);
    }
  }, [continueAsGuest]);

  const runOAuth = useCallback(
    async (provider: "google" | "apple") => {
      setFormError(null);
      setBusy(true);
      try {
        await oauth(provider);
        router.replace("/");
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Sign in failed. Try again."
        );
      } finally {
        setBusy(false);
      }
    },
    [oauth]
  );

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-canvas"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        className="flex-1 bg-canvas"
        contentContainerStyle={{
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: 20,
          gap: 24,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AuthHeader
          hero
          title="Welcome back"
          subtitle="Sign in to keep tracking your nutrition."
        />

        <Card className="gap-4">
          <Field
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
            textContentType="emailAddress"
            editable={!busy}
          />
          <Field
            label="Password"
            placeholder="Your password"
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            secureTextEntry
            autoCapitalize="none"
            textContentType="password"
            editable={!busy}
          />

          {formError ? (
            <Text className="text-caption text-danger-ink">{formError}</Text>
          ) : null}

          <Button
            label="Sign in"
            size="lg"
            fullWidth
            loading={busy}
            onPress={handleLogin}
          />

          <SocialAuthButtons
            busy={busy}
            onGoogle={() => runOAuth("google")}
            onApple={() => runOAuth("apple")}
          />
        </Card>

        {/* Guest entry */}
        <View className="gap-3">
          <View className="flex-row items-center gap-3">
            <View className="h-px flex-1 bg-line" />
            <Text className="text-caption font-medium text-content-muted">
              or
            </Text>
            <View className="h-px flex-1 bg-line" />
          </View>
          <Button
            label="Continue as guest"
            variant="secondary"
            size="lg"
            fullWidth
            disabled={busy}
            onPress={runGuest}
            accessibilityLabel="Continue as guest without an account"
          />
          <Text className="text-center text-caption text-content-muted">
            Track meals instantly. AI lookup, meal prep & history unlock with a
            free account.
          </Text>
        </View>

        <View className="flex-row items-center justify-center gap-1.5">
          <Text className="text-body text-content-secondary">
            New here?
          </Text>
          <Link href="/auth/signup" asChild>
            <Text className="text-body font-semibold text-brand-dark">
              Create an account
            </Text>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
