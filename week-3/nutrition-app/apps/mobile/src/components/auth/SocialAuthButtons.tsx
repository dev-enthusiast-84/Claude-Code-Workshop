import { useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { Button } from "@/components/ui";

interface SocialAuthButtonsProps {
  busy: boolean;
  onGoogle: () => void;
  onApple: () => void;
}

/**
 * Continue with Google + Sign in with Apple. The Apple button only renders on
 * iOS when the OS reports Apple authentication is available.
 */
export function SocialAuthButtons({
  busy,
  onGoogle,
  onApple,
}: SocialAuthButtonsProps) {
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    let active = true;
    if (Platform.OS === "ios") {
      AppleAuthentication.isAvailableAsync()
        .then((ok) => {
          if (active) setAppleAvailable(ok);
        })
        .catch(() => {
          if (active) setAppleAvailable(false);
        });
    }
    return () => {
      active = false;
    };
  }, []);

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <View className="h-px flex-1 bg-line" />
        <Text className="text-caption font-semibold uppercase tracking-wide text-content-muted">
          or
        </Text>
        <View className="h-px flex-1 bg-line" />
      </View>

      <Button
        label="Continue with Google"
        variant="secondary"
        size="lg"
        fullWidth
        disabled={busy}
        onPress={onGoogle}
        accessibilityLabel="Continue with Google"
      />

      {appleAvailable ? (
        <Button
          label="Sign in with Apple"
          variant="secondary"
          size="lg"
          fullWidth
          disabled={busy}
          onPress={onApple}
          accessibilityLabel="Sign in with Apple"
        />
      ) : null}
    </View>
  );
}
