const fs = require('fs');
const path = require('path');

const config = require('./metro.config.js');

const FDROID_INFIX = '.fdroid';
const baseResolveRequest = config.resolver.resolveRequest;

function fdroidSibling(filePath) {
  const { dir, name, ext } = path.parse(filePath);
  const sibling = path.join(dir, `${name}${FDROID_INFIX}${ext}`);
  return fs.existsSync(sibling) ? sibling : undefined;
}

function fdroidResolveRequest(context, moduleName, platform) {
  const resolution = baseResolveRequest(context, moduleName, platform);
  const sibling =
    resolution.type === 'sourceFile'
      ? fdroidSibling(resolution.filePath)
      : undefined;
  return sibling === undefined
    ? resolution
    : { ...resolution, filePath: sibling };
}

module.exports = {
  ...config,
  resolver: { ...config.resolver, resolveRequest: fdroidResolveRequest },
};
