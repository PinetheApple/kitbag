import path from 'node:path';

import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';

import { coreStateBundles } from '../boundaries.ts';
import { createRule } from '../utils/create-rule.ts';
import { isRelative, toPosix } from '../utils/package-path.ts';

const SRC_MARKER = '/packages/core-state/src/';
const SELF_PREFIX = '@kitbag/core-state/';

type MessageIds = 'coreImportsBundle' | 'bundleImportsBundle';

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

function importTypeSource(node: TSESTree.TSImportType): TSESTree.Node | null {
  const { argument } = node;
  return argument.type === AST_NODE_TYPES.TSLiteralType
    ? argument.literal
    : null;
}

function resolveTarget(
  root: string,
  fromFile: string,
  specifier: string,
): string | undefined {
  if (isRelative(specifier)) {
    return path.posix.resolve(path.posix.dirname(fromFile), specifier);
  }
  if (specifier.startsWith(SELF_PREFIX)) {
    return root + specifier.slice(SELF_PREFIX.length);
  }
  return undefined;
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
    const check = (source: TSESTree.Node | null): void => {
      const specifier = specifierOf(source);
      if (source === null || specifier === undefined) return;
      const resolved = resolveTarget(root, fromFile, specifier);
      if (resolved === undefined) return;
      const target = bundleOf(folderOf(root, resolved));
      if (target === undefined || target === from) return;
      context.report({
        node: source,
        messageId:
          from === undefined ? 'coreImportsBundle' : 'bundleImportsBundle',
        data: { source: specifier, target, from },
      });
    };
    return {
      ImportDeclaration: (node) => {
        check(node.source);
      },
      ExportNamedDeclaration: (node) => {
        check(node.source);
      },
      ExportAllDeclaration: (node) => {
        check(node.source);
      },
      ImportExpression: (node) => {
        check(node.source);
      },
      TSImportType: (node) => {
        check(importTypeSource(node));
      },
    };
  },
});
