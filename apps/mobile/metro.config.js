// Metro for an app that is not in an npm workspace: the shared logic lives in
// ../../packages/core (linked as @ubgolf/core), outside this folder, so Metro
// is told to watch it too.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const core = path.resolve(__dirname, '../../packages/core');

config.watchFolders = [...(config.watchFolders || []), core];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

module.exports = config;
