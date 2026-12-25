const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const monorepoFrontendRoot = path.resolve(projectRoot, "..");
const sharedPackageRoot = path.resolve(monorepoFrontendRoot, "shared");

const config = getDefaultConfig(projectRoot);

// Watch @janmitra/shared so changes reflect immediately in Metro
config.watchFolders = [sharedPackageRoot];

// Resolve node_modules from mobile-app first, then frontend root
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoFrontendRoot, "node_modules"),
];

// Explicit alias for @janmitra/shared (zero RN/DOM imports inside shared)
config.resolver.extraNodeModules = {
  "@janmitra/shared": sharedPackageRoot,
};

module.exports = config;
