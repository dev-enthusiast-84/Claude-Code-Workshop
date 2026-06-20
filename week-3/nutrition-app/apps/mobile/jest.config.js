/**
 * Jest config for the Expo mobile app.
 *
 * Uses the `jest-expo` preset (RN + Expo module resolution / babel) and a single
 * setup file that mocks every native module so the logic-heavy code (auth-db,
 * authStore, nativeStorage) and key components are testable without a simulator.
 *
 * `@calorie/core` ships raw TypeScript (`main: src/index.ts`), so it must be
 * transformed alongside react-native / expo packages.
 */
// `babel-preset-expo` inlines `process.env.EXPO_PUBLIC_*` at transform time, so
// these must be set before Jest transforms any source. Fixing them here gives
// the bundled-app code stable, testable values for the Gemini key and Google
// OAuth client ids (see aiKey.ts / useGoogleAuth.ts).
process.env.EXPO_PUBLIC_GEMINI_API_KEY =
  process.env.EXPO_PUBLIC_GEMINI_API_KEY || "test-gemini-key";
process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || "test-google-client-id";

const transformPackages = [
  "react-native",
  "expo",
  "expo-.*",
  "@expo",
  "@expo/.*",
  "nativewind",
  "react-native-css-interop",
  "@calorie/core",
  "@calorie",
  "react-native-reanimated",
  "react-native-safe-area-context",
].join("|");

module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  transformIgnorePatterns: [
    `node_modules/(?!((jest-)?react-native|@react-native(-community)?|${transformPackages})/)`,
  ],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    // Global stylesheet imported by the root layout — stub under jest.
    "\\.css$": "<rootDir>/__mocks__/styleMock.js",
  },
  collectCoverage: false,
  collectCoverageFrom: [
    "src/**/*.{ts,tsx}",
    "app/**/*.{ts,tsx}",
    "!src/**/*.d.ts",
    "!app/**/*.d.ts",
    "!src/lib/dbTestUtils.ts",
    "!src/lib/__mocks__/**",
  ],
  coverageReporters: ["text", "json-summary"],
  coverageThreshold: {
    global: {
      // Statements/lines/functions are held high; branch coverage is a touch
      // lower because several remaining branches are defensive `?? default`
      // fallbacks and RN Animated effects that aren't meaningfully testable
      // under jsdom. Actuals run well above these floors.
      statements: 90,
      branches: 75,
      functions: 90,
      lines: 90,
    },
  },
};
