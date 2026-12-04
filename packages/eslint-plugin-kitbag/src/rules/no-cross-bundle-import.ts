import path from 'node:path';

import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';

import { coreStateBundles } from '../boundaries.ts';
import { createRule } from '../utils/create-rule.ts';

const SRC_MARKER = '/packages/core-state/src/';
const RELATIVE_PREFIX = '.';

type MessageIds = 'coreImportsBundle' | 'bundleImportsBundle';
type SourcedNode =
  | TSESTree.ExportAllDeclaration
  | TSESTree.ExportNamedDeclaration
  | TSESTree.ImportDeclaration
  | TSESTree.ImportExpression;

function toPosix(filename: string): string {
  return filename.replaceAll('\\', '/');
}

function srcRoot(filename: string): string | undefined {
  const posix = toPosix(filename);
  const at = posix.lastIndexOf(SRC_MARKER);
  return at === -1 ? undefined : posix.slice(0, at + SRC_MARKER.length);
}

function folderOf(root: string, target: string): string | undefined {
  if (!target.startsWith(root)) return undefined;
  return target.slice(root.length).split('/')[0];
}

function bundleOf(folder: string | undefined): string | undefined {
  return folder === undefined ? undefined : coreStateBundles[folder];
}

function specifierOf(source: TSESTree.Node | null): string | undefined {
  if (source?.type !== AST_NODE_TYPES.Literal) return undefined;
  return typeof source.value === 'string' ? source.value : undefined;
}

export const noCrossBundleImport = createRule<[], MessageIds>({
  name: 'no-cross-bundle-import',
  meta: {
    defaultOptions: [],
    type: 'problem',
    docs: {
      description:
        "A core-state folder never imports another tool bundle's folder.",
    },
    schema: [],
    messages: {
      coreImportsBundle:
        "'{{source}}' belongs to the {{target}} bundle, which core cannot " +
        'import: the bundle may be absent. Move what is shared into core.',
      bundleImportsBundle:
        "'{{source}}' belongs to the {{target}} bundle, which the {{from}} " +
        'bundle cannot import: either may be installed alone. Move what is ' +
        'shared into core.',
    },
  },
  create(context) {
    const root = srcRoot(context.filename);
    if (root === undefined) return {};
    const fromFile = toPosix(context.filename);
    const from = bundleOf(folderOf(root, fromFile));
    const check = (node: SourcedNode): void => {
      const specifier = specifierOf(node.source);
      if (!specifier?.startsWith(RELATIVE_PREFIX)) return;
      const resolved = path.posix.resolve(
        path.posix.dirname(fromFile),
        specifier,
      );
      const target = bundleOf(folderOf(root, resolved));
      if (target === undefined || target === from) return;
      context.report({
        node: node.source ?? node,
        messageId:
          from === undefined ? 'coreImportsBundle' : 'bundleImportsBundle',
        data: { source: specifier, target, from },
      });
    };
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    };
  },
});
