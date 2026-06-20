import { Redirect, Stack } from "expo-router";
import { View } from "react-native";
import { useAuth } from "@/lib/AuthContext";
import { useThemeColors } from "@/theme";

/**
 * Auth stack. If a session already exists, bounce straight to the app. The
 * splash/loading state is handled by the root layout.
 */
export default function AuthLayout() {
  const { user, loading } = useAuth();
  const colors = useThemeColors();

  if (loading) {
    return <View className="flex-1 bg-canvas" />;
  }
  if (user) {
    return <Redirect href="/" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="verify" />
    </Stack>
  );
}
