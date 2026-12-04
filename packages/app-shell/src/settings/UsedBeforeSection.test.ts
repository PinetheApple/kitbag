// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { NO_TOOL_DATA, type AbsentTool } from '@kitbag/core-state';
import { act, createElement, type ReactNode } from 'react';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

import { formatBytes } from './bytes.ts';
import { catalogueTool } from './catalogueTool.test-helper.ts';
import { INSTALL } from './toolPageText.ts';
import { installAllLabel, joined, USED_BEFORE_LABEL } from './toolsText.ts';

type Props = Record<string, unknown> & { readonly children?: ReactNode };

vi.mock('react-native', () => ({ View: 'View', Text: 'Text' }));
vi.mock('@kitbag/core-design', async (original) => {
  const { createElement: h } = await import('react');
  const host = (name: string) => (props: Props) => h(name, props);
  return {
    ...(await original<Record<string, unknown>>()),
    Button: host('Button'),
    ListRow: host('ListRow'),
    SectionHeader: host('SectionHeader'),
  };
});

const { UsedBeforeSection } = await import('./UsedBeforeSection.tsx');

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const KEPT_TOOL = catalogueTool('kept-tool', { name: 'Kept tool' });
const KEPT_ITEMS = 2;

type ToolAction = (toolId: string) => void;

function render(
  tools: readonly AbsentTool[],
  onOpen: ToolAction = vi.fn(),
  onInstall: ToolAction = vi.fn(),
  onInstallAll: () => void = vi.fn(),
): ReactTestInstance {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = create(
      createElement(UsedBeforeSection, {
        tools,
        onOpen,
        onInstall,
        onInstallAll,
      }),
    );
  });
  if (renderer === undefined) throw new Error('not mounted');
  return renderer.root;
}

function isHost(node: ReactTestInstance, name: string): boolean {
  return (node.type as unknown) === name;
}

describe('You used these before (9d)', () => {
  it('is hidden when the user had none of the absent tools', () => {
    const root = render([]);
    expect(root.findAll((n) => isHost(n, 'SectionHeader'))).toHaveLength(0);
    expect(root.findAll((n) => isHost(n, 'ListRow'))).toHaveLength(0);
  });

  it('heads its rows with You used these before', () => {
    const root = render([{ tool: KEPT_TOOL, data: NO_TOOL_DATA }]);
    expect(root.find((n) => isHost(n, 'SectionHeader')).props.label).toBe(
      USED_BEFORE_LABEL,
    );
  });

  it("shows the kept item count and opens the tool's page from its row", () => {
    const onOpen = vi.fn<(toolId: string) => void>();
    const root = render(
      [{ tool: KEPT_TOOL, data: { bytes: 4, items: KEPT_ITEMS } }],
      onOpen,
    );
    const row = root.find((n) => isHost(n, 'ListRow'));
    expect(row.props.subtitle).toBe(
      joined(formatBytes(KEPT_TOOL.sizeBytes), '2 items kept'),
    );
    act(() => {
      (row.props.onPress as () => void)();
    });
    expect(onOpen).toHaveBeenCalledWith(KEPT_TOOL.toolId);
  });

  it('shows only the size when nothing is kept', () => {
    const root = render([{ tool: KEPT_TOOL, data: NO_TOOL_DATA }]);
    expect(root.find((n) => isHost(n, 'ListRow')).props.subtitle).toBe(
      formatBytes(KEPT_TOOL.sizeBytes),
    );
  });

  it('offers Install all with the total size in its header', () => {
    const onInstallAll = vi.fn();
    const other = catalogueTool('other-tool', { name: 'Other tool' });
    const root = render(
      [
        { tool: KEPT_TOOL, data: NO_TOOL_DATA },
        { tool: other, data: NO_TOOL_DATA },
      ],
      vi.fn(),
      vi.fn(),
      onInstallAll,
    );
    const header = root.find((n) => isHost(n, 'SectionHeader'));
    const action = header.props.action as { props: Record<string, unknown> };
    expect(action.props.label).toBe(
      installAllLabel(KEPT_TOOL.sizeBytes + other.sizeBytes),
    );
    expect(action.props.variant).toBe('primary');
    act(() => {
      (action.props.onPress as () => void)();
    });
    expect(onInstallAll).toHaveBeenCalledOnce();
  });

  it('installs one tool from its row', () => {
    const onInstall = vi.fn<ToolAction>();
    const root = render(
      [{ tool: KEPT_TOOL, data: NO_TOOL_DATA }],
      vi.fn(),
      onInstall,
    );
    const row = root.find((n) => isHost(n, 'ListRow'));
    const button = row.props.trailing as { props: Record<string, unknown> };
    expect(button.props.label).toBe(INSTALL);
    expect(button.props.variant).toBe('tonal');
    act(() => {
      (button.props.onPress as () => void)();
    });
    expect(onInstall).toHaveBeenCalledWith(KEPT_TOOL.toolId);
  });
});
