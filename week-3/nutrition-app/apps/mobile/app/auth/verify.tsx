import { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/AuthContext";
import { IS_DEV } from "@/lib/authStore";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { Button, Card, Field } from "@/components/ui";

export default function VerifyScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ email?: string; devCode?: string }>();
  const email = typeof params.email === "string" ? params.email : "";

  const { verify, resend } = useAuth();

  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(
    typeof params.devCode === "string" && params.devCode ? params.devCode : null
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleVerify = useCallback(async () => {
    setError(null);
    setNotice(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit code.");
      return;
    }
    setBusy(true);
    try {
      await verify(email, code.trim());
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  }, [code, email, verify]);

  const handleResend = useCallback(async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const result = await resend(email);
      if (IS_DEV && result.devCode) {
        setDevCode(result.devCode);
        setNotice("A new code was generated.");
      } else {
        setNotice("We sent a new code to your email.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't resend the code.");
    } finally {
      setBusy(false);
    }
  }, [email, resend]);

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
          title="Verify your email"
          subtitle={
            email
              ? `Enter the 6-digit code we sent to ${email}.`
              : "Enter the 6-digit code we sent you."
          }
        />

        <Card className="gap-4">
          {IS_DEV && devCode ? (
            <View className="rounded-field bg-brand-soft p-3">
              <Text className="text-caption font-semibold uppercase tracking-wide text-brand-ink">
                Dev mode — your code
              </Text>
              <Text className="text-title font-extrabold tracking-widest text-brand-ink">
                {devCode}
              </Text>
            </View>
          ) : null}

          <Field
            label="Verification code"
            placeholder="123456"
            value={code}
            onChangeText={(t) => setCode(t.replace(/[^0-9]/g, "").slice(0, 6))}
            error={error ?? undefined}
            keyboardType="number-pad"
            inputMode="numeric"
            textContentType="oneTimeCode"
            maxLength={6}
            editable={!busy}
          />

          {notice ? (
            <Text className="text-caption text-brand-dark">{notice}</Text>
          ) : null}

          <Button
            label="Verify & continue"
            size="lg"
            fullWidth
            loading={busy}
            onPress={handleVerify}
          />

          <Button
            label="Resend code"
            variant="ghost"
            size="md"
            fullWidth
            disabled={busy}
            onPress={handleResend}
          />
        </Card>

        <View className="items-center">
          <Button
            label="Back to sign in"
            variant="ghost"
            size="sm"
            onPress={() => router.replace("/auth/login")}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
