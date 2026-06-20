module.exports = function (api) {
  // Cache key varies by env so the test vs native plugin sets don't collide.
  const isTest = api.env("test");
  api.cache.using(() => process.env.NODE_ENV);
  // Under Jest the reanimated worklets babel plugin isn't needed (animations
  // aren't exercised) and its native dependency (react-native-worklets) isn't
  // part of the test toolchain, so skip it to keep babel resolvable.
  // Under Jest, skip NativeWind's babel preset: it pulls in
  // react-native-css-interop -> react-native-worklets/plugin (not installed for
  // tests), and `className` is mocked to a no-op anyway. Use the plain React JSX
  // runtime so components render as standard React Native elements.
  if (isTest) {
    return {
      presets: ["babel-preset-expo"],
      plugins: [],
    };
  }
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
    plugins: [
      // react-native-reanimated/plugin MUST be listed last.
      "react-native-reanimated/plugin",
    ],
  };
};
