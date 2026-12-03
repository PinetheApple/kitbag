import { TOOL_TYPES_IMPORT } from '@kitbag/core-plugin-api';
import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';

import { createRule } from '../utils/create-rule.ts';

type MessageIds = 'valueImport';
type Kind = 'type' | 'value';
type SourcedNode =
  | TSESTree.ExportAllDeclaration
  | TSESTree.ExportNamedDeclaration
  | TSESTree.ImportDeclaration;

const TYPE_KIND: Kind = 'type';
const VALUE_KIND: Kind = 'value';

function allTypes(kinds: readonly Kind[]): boolean {
  return kinds.length > 0 && kinds.every((kind) => kind === TYPE_KIND);
}

function importIsTypeOnly(node: TSESTree.ImportDeclaration): boolean {
  return (
    node.importKind === TYPE_KIND ||
    allTypes(
      node.specifiers.map((specifier) =>
        specifier.type === AST_NODE_TYPES.ImportSpecifier
          ? specifier.importKind
          : VALUE_KIND,
      ),
    )
  );
}

function exportIsTypeOnly(node: TSESTree.ExportNamedDeclaration): boolean {
  return (
    node.exportKind === TYPE_KIND ||
    allTypes(node.specifiers.map((specifier) => specifier.exportKind))
  );
}

export const pluginApiTypesOnly = createRule<[], MessageIds>({
  name: 'plugin-api-types-only',
  meta: {
    defaultOptions: [],
    type: 'problem',
    docs: {
      description:
        'A downloadable tool imports only types from the contract package (SPEC §13.1).',
    },
    schema: [],
    messages: {
      valueImport:
        "'{{source}}' is an empty module in a downloaded tool, so every value " +
        'imported from it is undefined. Import types only; take values from ' +
        'ToolHost or a host module.',
    },
  },
  create(context) {
    const check = (node: SourcedNode, typeOnly: boolean): void => {
      if (node.source?.value !== TOOL_TYPES_IMPORT || typeOnly) return;
      context.report({
        node: node.source,
        messageId: 'valueImport',
        data: { source: TOOL_TYPES_IMPORT },
      });
    };
    return {
      ImportDeclaration: (node) => {
        check(node, importIsTypeOnly(node));
      },
      ExportNamedDeclaration: (node) => {
        check(node, exportIsTypeOnly(node));
      },
      ExportAllDeclaration: (node) => {
        check(node, node.exportKind === TYPE_KIND);
      },
    };
  },
});
