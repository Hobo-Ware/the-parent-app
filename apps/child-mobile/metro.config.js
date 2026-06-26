// Monorepo-aware Metro config. Watches the workspace root and resolves modules
// from both the app and the root node_modules, so Metro finds Expo's packages
// and the workspace `@the-parent-app/*` deps under bun's layout.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
// Keep hierarchical lookup ON so Metro walks bun's nested .bun store to find
// Expo's deep transitives; add the app + root node_modules as extra roots.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];
// Honor the workspace packages' "exports" maps (e.g. @the-parent-app/core/entry).
config.resolver.unstable_enablePackageExports = true;

module.exports = config;
