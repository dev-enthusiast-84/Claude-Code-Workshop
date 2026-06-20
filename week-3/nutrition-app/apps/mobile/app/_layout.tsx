import "../global.css";
import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from "@expo-google-fonts/montserrat";
import {
  OpenSans_400Regular,
  OpenSans_600SemiBold,
  OpenSans_700Bold,
  useFonts,
} from "@expo-google-fonts/open-sans";
import { getDb } from "@/lib/db";
import { AuthProvider, useAuth } from "@/lib/AuthContext";
import { ThemeProvider, useTheme, useThemeColors } from "@/theme";
import { themeVarsFor } from "@/theme/themes";

// Initialize the on-device database (schema + seed) as the module loads, so the
// first screen render already has data available.
getDb();

/** Branded header title: a brand-green mark + the NutriTrack wordmark. */
function HeaderTitle() {
  return (
    <View className="flex-row items-center">
      <View className="mr-2.5 h-8 w-8 items-center justify-center rounded-field bg-brand">
        <Text className="font-heading text-bodyLg text-brand-on">N</Text>
      </View>
      <View>
        <Text className="font-heading text-title text-content">NutriTrack</Text>
        <Text className="font-sans-medium text-micro uppercase tracking-wide text-brand-ink">
          Eat well · live well
        </Text>
      </View>
    </View>
  );
}

/** Full-screen branded splash shown while the session is restoring. */
function Splash() {
  const colors = useThemeColors();
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-canvas">
      <View className="h-16 w-16 items-center justify-center rounded-card bg-brand">
        <Text className="font-heading text-display text-brand-on">N</Text>
      </View>
      <ActivityIndicator color={colors.brand} />
    </View>
  );
}

/**
 * Auth gate: while loading, show the splash. Once loaded, redirect signed-out
 * users into the /auth group and signed-in users out of it.
 */
function RootNavigator() {
  const { user, loading } = useAuth();
  const colors = useThemeColors();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const inAuthGroup = segments[0] === "auth";
    if (!user && !inAuthGroup) {
      router.replace("/auth/login");
    } else if (user && inAuthGroup) {
      router.replace("/");
    }
  }, [user, loading, segments, router]);

  if (loading) {
    return <Splash />;
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.content,
        headerTitleStyle: { color: colors.content },
        headerShadowVisible: false,
        headerTitleAlign: "left",
        contentStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          headerTitle: () => <HeaderTitle />,
        }}
      />
      <Stack.Screen
        name="settings"
        options={{
          title: "Settings",
          presentation: "card",
        }}
      />
      <Stack.Screen name="auth" options={{ headerShown: false }} />
    </Stack>
  );
}

/**
 * Applies the active theme's CSS variables at the app root (so every
 * className-based color resolves against the current theme) and drives the
 * StatusBar from the resolved theme.
 */
function ThemedApp() {
  const { resolved } = useTheme();
  return (
    <View style={[{ flex: 1 }, themeVarsFor(resolved)]}>
      <StatusBar style={resolved === "dark" ? "light" : "dark"} />
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    OpenSans_400Regular,
    OpenSans_600SemiBold,
    OpenSans_700Bold,
  });

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {fontsLoaded ? <ThemedApp /> : <Splash />}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
