/**
 * Global Jest setup: mock every Expo / native module the app touches so the
 * pure logic and component trees can run under jsdom/node without a simulator.
 *
 * Strategy:
 * - expo-secure-store  -> in-memory Map (async API).
 * - expo-crypto        -> deterministic SHA-ish digest + deterministic bytes,
 *                         so password hashing is reproducible and verifiable.
 * - expo-image-picker / web-browser / auth-session / apple-auth -> stubs.
 * - expo-router        -> router/Link/Stack/Redirect stubs.
 * - nativewind         -> className is a no-op (components render plain RN).
 * - react-native-safe-area-context -> static insets + passthrough provider.
 *
 * NOTE: `src/lib/db.ts` itself is replaced per-test-file via `jest.mock("./db")`
 * which picks up `src/lib/__mocks__/db.ts` (an in-memory store). That is more
 * reliable than emulating the full expo-sqlite engine.
 */

// Cold runs transform the whole RN/Expo graph on first import; give async
// component tests headroom so the initial (uncached) babel transform doesn't
// trip the default 5s per-test timeout under full parallelism.
jest.setTimeout(20000);

// --- @react-native-async-storage/async-storage ------------------------------
// The theme provider persists the user's color-scheme preference here. Use the
// package's official in-memory jest mock so the native module isn't required.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

// --- expo-secure-store: in-memory async map ---------------------------------
jest.mock("expo-secure-store", () => {
  const mem = new Map<string, string>();
  return {
    __mem: mem,
    setItemAsync: jest.fn(async (k: string, v: string) => {
      mem.set(k, v);
    }),
    getItemAsync: jest.fn(async (k: string) => (mem.has(k) ? mem.get(k)! : null)),
    deleteItemAsync: jest.fn(async (k: string) => {
      mem.delete(k);
    }),
  };
});

// --- expo-crypto: deterministic digest + bytes ------------------------------
jest.mock("expo-crypto", () => {
  // Tiny deterministic non-cryptographic hash (FNV-1a) rendered as hex. Good
  // enough to verify "same input -> same hash, different input -> different".
  const digest = (input: string): string => {
    let h = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, "0").repeat(8);
  };
  let counter = 0;
  return {
    CryptoDigestAlgorithm: { SHA256: "SHA-256" },
    digestStringAsync: jest.fn(async (_algo: string, data: string) => digest(data)),
    // Deterministic-but-unique bytes so salts differ across calls in a run.
    getRandomBytesAsync: jest.fn(async (n: number) => {
      const arr = new Uint8Array(n);
      for (let i = 0; i < n; i++) arr[i] = (counter * 31 + i) & 0xff;
      counter++;
      return arr;
    }),
  };
});

// --- expo-image-picker ------------------------------------------------------
jest.mock("expo-image-picker", () => ({
  MediaTypeOptions: { Images: "Images" },
  requestCameraPermissionsAsync: jest.fn(async () => ({ status: "granted", granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ status: "granted", granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: null })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));

// --- expo-camera ------------------------------------------------------------
jest.mock("expo-camera", () => {
  const React = require("react");
  return {
    // Permission hook: default to "not granted yet" (null). Tests can override
    // via jest.spyOn(Camera, "useCameraPermissions").
    useCameraPermissions: jest.fn(() => [
      null,
      jest.fn(async () => ({ granted: true })),
    ]),
    CameraView: (props: Record<string, unknown>) =>
      React.createElement("CameraView", props),
  };
});

// --- expo-google-fonts (Montserrat + Open Sans) -----------------------------
// useFonts resolves immediately as "loaded" so the root layout renders.
jest.mock("@expo-google-fonts/montserrat", () => ({
  Montserrat_600SemiBold: "Montserrat_600SemiBold",
  Montserrat_700Bold: "Montserrat_700Bold",
}));
jest.mock("@expo-google-fonts/open-sans", () => ({
  OpenSans_400Regular: "OpenSans_400Regular",
  OpenSans_600SemiBold: "OpenSans_600SemiBold",
  OpenSans_700Bold: "OpenSans_700Bold",
  useFonts: () => [true, null],
}));

// --- expo-status-bar --------------------------------------------------------
jest.mock("expo-status-bar", () => ({ StatusBar: () => null }));

// --- expo-notifications: local-notification scheduling stubs ----------------
// Permissions default to granted so enabling reminders proceeds; individual
// tests can override via the exported jest.fn()s.
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => "notif-id"),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  getPermissionsAsync: jest.fn(async () => ({
    granted: true,
    canAskAgain: true,
    status: "granted",
  })),
  requestPermissionsAsync: jest.fn(async () => ({
    granted: true,
    canAskAgain: true,
    status: "granted",
  })),
}));

// --- expo-web-browser -------------------------------------------------------
jest.mock("expo-web-browser", () => ({
  maybeCompleteAuthSession: jest.fn(),
  openBrowserAsync: jest.fn(async () => ({ type: "dismiss" })),
}));

// --- expo-auth-session (Google provider) ------------------------------------
jest.mock("expo-auth-session/providers/Google", () => ({
  useAuthRequest: jest.fn(() => [
    null, // request
    null, // response
    jest.fn(async () => ({ type: "cancel" })), // promptAsync
  ]),
}));

// --- expo-apple-authentication ----------------------------------------------
jest.mock("expo-apple-authentication", () => ({
  isAvailableAsync: jest.fn(async () => false),
  signInAsync: jest.fn(async () => ({
    user: "apple-user-1",
    email: "apple@example.com",
    fullName: { givenName: "Ada", familyName: "Lovelace" },
  })),
  AppleAuthenticationScope: { FULL_NAME: "FULL_NAME", EMAIL: "EMAIL" },
}));

// --- expo-router ------------------------------------------------------------
jest.mock("expo-router", () => {
  const React = require("react");
  const router = {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    navigate: jest.fn(),
    setParams: jest.fn(),
  };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => ({}),
    useGlobalSearchParams: () => ({}),
    usePathname: () => "/",
    useSegments: () => [],
    Redirect: ({ href }: { href: string }) =>
      React.createElement("Redirect", { href }),
    Link: ({ children }: { children: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    Stack: Object.assign(
      ({ children }: { children: React.ReactNode }) =>
        React.createElement(React.Fragment, null, children),
      { Screen: () => null }
    ),
    Slot: ({ children }: { children: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
  };
});

// --- nativewind: className is a no-op ---------------------------------------
jest.mock("nativewind", () => ({
  styled: (Component: unknown) => Component,
  useColorScheme: () => ({ colorScheme: "dark", setColorScheme: jest.fn() }),
  cssInterop: jest.fn(),
  remapProps: jest.fn(),
  verifyInstallation: jest.fn(),
  // `vars(map)` returns a style object holding the CSS variables; for the RN
  // test renderer a passthrough of the map is sufficient.
  vars: (map: Record<string, string>) => map,
}));

// --- react-native-safe-area-context -----------------------------------------
jest.mock("react-native-safe-area-context", () => {
  const React = require("react");
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    SafeAreaView: ({ children }: { children: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

// Silence noisy RN animation warnings in the test log.
jest.spyOn(console, "warn").mockImplementation((...args: unknown[]) => {
  const msg = String(args[0] ?? "");
  if (/useNativeDriver|Animated|act\(/.test(msg)) return;
  // eslint-disable-next-line no-console
});
