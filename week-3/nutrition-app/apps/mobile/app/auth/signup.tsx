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
import { checkSignup } from "@calorie/core";
import { useAuth } from "@/lib/AuthContext";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";
import { Button, Card, Field } from "@/components/ui";

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const { signUp, oauth } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    name?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSignup = useCallback(async () => {
    setFormError(null);
    const check = checkSignup({ email, password, name });
    setErrors(check.errors);
    if (!check.ok) return;

    setBusy(true);
    try {
      const result = await signUp({
        email,
        password,
        name: name.trim() || undefined,
      });
      // Move to the verification step. In dev we forward the generated code so
      // the verify screen can display it (no real email is sent on-device).
      router.push({
        pathname: "/auth/verify",
        params: { email: result.email, devCode: result.devCode ?? "" },
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Couldn't create your account."
      );
    } finally {
      setBusy(false);
    }
  }, [email, password, name, signUp]);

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
          title="Create your account"
          subtitle="Track meals, plan ahead, and build grocery lists."
        />

        <Card className="gap-4">
          <Field
            label="Name (optional)"
            placeholder="Alex Rivera"
            value={name}
            onChangeText={setName}
            error={errors.name}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            editable={!busy}
          />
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
            placeholder="At least 8 characters"
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            secureTextEntry
            autoCapitalize="none"
            textContentType="newPassword"
            editable={!busy}
          />

          {formError ? (
            <Text className="text-caption text-danger-ink">{formError}</Text>
          ) : null}

          <Button
            label="Create account"
            size="lg"
            fullWidth
            loading={busy}
            onPress={handleSignup}
          />

          <SocialAuthButtons
            busy={busy}
            onGoogle={() => runOAuth("google")}
            onApple={() => runOAuth("apple")}
          />
        </Card>

        <View className="flex-row items-center justify-center gap-1.5">
          <Text className="text-body text-content-secondary">
            Already have an account?
          </Text>
          <Link href="/auth/login" asChild>
            <Text className="text-body font-semibold text-brand-dark">
              Sign in
            </Text>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
