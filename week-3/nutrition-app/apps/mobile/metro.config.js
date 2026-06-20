// Metro config for an Expo app inside an npm-workspaces monorepo.
// - watch the workspace root so changes in packages/* are picked up
// - resolve modules from both the app's and the root's node_modules
// - transpile the @calorie/core TypeScript source (it ships raw .ts)
// - wrap with NativeWind for Tailwind className support
const { getDefaultConfig } = require("@expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// 1. Watch all files within the monorepo.
config.watchFolders = [workspaceRoot];

// 2. Let Metro resolve packages from the app first, then the workspace root.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// 3. Keep hierarchical lookup so symlinked workspace packages resolve their deps.
config.resolver.disableHierarchicalLookup = false;

module.exports = withNativeWind(config, { input: "./global.css" });
