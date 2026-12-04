const fs = require('fs');
const path = require('path');

const VARIANT_INFIX = { fdroid: '.fdroid', github: '.github' };
const WORKSPACE_PACKAGES = path.resolve(__dirname, '..') + path.sep;
const NODE_MODULES = `${path.sep}node_modules${path.sep}`;

function isWorkspaceSource(filePath) {
  return (
    filePath.startsWith(WORKSPACE_PACKAGES) && !filePath.includes(NODE_MODULES)
  );
}

function variantSibling(filePath, infix) {
  if (!isWorkspaceSource(filePath)) return undefined;
  const { dir, name, ext } = path.parse(filePath);
  const sibling = path.join(dir, `${name}${infix}${ext}`);
  return fs.existsSync(sibling) ? sibling : undefined;
}

function withVariantSiblings(config, infix) {
  const baseResolveRequest = config.resolver.resolveRequest;
  function resolveRequest(context, moduleName, platform) {
    const resolution = baseResolveRequest(context, moduleName, platform);
    const sibling =
      resolution.type === 'sourceFile'
        ? variantSibling(resolution.filePath, infix)
        : undefined;
    return sibling === undefined
      ? resolution
      : { ...resolution, filePath: sibling };
  }
  return { ...config, resolver: { ...config.resolver, resolveRequest } };
}

module.exports = { VARIANT_INFIX, withVariantSiblings };
