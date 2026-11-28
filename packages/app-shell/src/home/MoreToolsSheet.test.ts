import type { ToolCatalogueTool } from '@kitbag/core-native';
import { DOWNLOAD_OFFER, type DownloadOffer } from '@kitbag/core-state';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  hasHomeTile,
  HOME_TOOLS,
  TOOL_ID,
  type BuiltTool,
} from './registry.ts';

type Props = Record<string, unknown> & { readonly children?: ReactNode };

const recorded = vi.hoisted(() => ({
  sheets: [] as Props[],
  rows: [] as Props[],
  shown: [] as string[],
  hints: [] as ReactNode[],
}));

vi.mock('react-native', async () => {
  const { createElement: create } = await import('react');
  return {
    View: (props: Props) => create('div', null, props.children),
  };
});

vi.mock('@kitbag/core-design', async (original) => {
  const { createElement: create } = await import('react');
  return {
    ...(await original<Record<string, unknown>>()),
    createThemedStyles: () => () => ({}),
    Sheet: (props: Props) => {
      recorded.sheets.push(props);
      return create('div', null, props.children);
    },
    SheetHint: (props: Props) => {
      recorded.hints.push(props.children);
      return null;
    },
    SectionHeader: (props: Props) => {
      recorded.shown.push(`section:${String(props.label)}`);
      return null;
    },
    ToolRow: (props: Props) => {
      recorded.rows.push(props);
      recorded.shown.push(String(props.title));
      return null;
    },
  };
});

const { MoreToolsSheet } = await import('./MoreToolsSheet.tsx');

function tool(id: string): BuiltTool {
  const found = HOME_TOOLS.find((t) => t.id === id);
  if (found === undefined || !hasHomeTile(found)) throw new Error(id);
  return found;
}

function download(toolId: string, name: string): ToolCatalogueTool {
  return {
    toolId,
    name,
    icon: 'mic',
    summary: 'Record with the click, play it back',
    version: '0.9.0',
    sizeBytes: 1_600_000,
    capabilities: [],
    installedVersion: null,
    installedManifestSha256: null,
    installedBytes: 0,
    installedProblem: null,
    highWaterVersion: null,
  };
}

const TO_DOWNLOAD = [
  download('recorder', 'Practice recorder'),
  download('trainer', 'Intonation trainer'),
];

const tap = (title: string) => {
  const row = recorded.rows.find((r) => r.title === title);
  (row?.onPress as () => void)();
};

const closed = () => {
  (recorded.sheets[0]?.onClosed as () => void)();
};

const openStems = vi.fn();
const openPractice = vi.fn();
const onDismiss = vi.fn();
const onOpenToolPage = vi.fn<(toolId: string) => void>();
const onOpenTools = vi.fn();

function render(
  hidden: readonly BuiltTool[],
  offer: DownloadOffer | null,
): void {
  recorded.sheets.length = 0;
  recorded.rows.length = 0;
  recorded.shown.length = 0;
  recorded.hints.length = 0;
  vi.clearAllMocks();
  const opens: Readonly<Record<string, () => void>> = {
    [TOOL_ID.stems]: openStems,
    [TOOL_ID.practiceHistory]: openPractice,
  };
  renderToStaticMarkup(
    createElement(MoreToolsSheet, {
      visible: true,
      bottomInset: 0,
      onDismiss,
      onOpenToolPage,
      onOpenTools,
      data: {},
      offer,
      items: hidden.map((t) => ({
        tool: t,
        subtitle: `${t.name} subtext`,
        onPress: opens[t.id] ?? vi.fn(),
      })),
    }),
  );
}

describe('MoreToolsSheet with hidden tools only', () => {
  beforeEach(() => {
    render([tool(TOOL_ID.stems), tool(TOOL_ID.practiceHistory)], null);
  });

  it('is titled More tools and points to Edit for Home tiles', () => {
    expect(recorded.sheets[0]?.title).toBe('More tools');
    expect(recorded.hints).toEqual([
      'To make one a Home tile, tap Edit on Home.',
    ]);
  });

  it('lists each tool with its tile subtext', () => {
    expect(
      recorded.rows.map((row) => [row.title, row.subtitle, row.status]),
    ).toEqual([
      ['Stem songs', 'Stem songs subtext', 'ready'],
      ['Practice history', 'Practice history subtext', 'ready'],
    ]);
    expect(recorded.shown).not.toContain('section:To download');
  });

  it('closes the sheet and opens the tapped tool only once it has closed', () => {
    tap('Practice history');
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(openPractice).not.toHaveBeenCalled();
    closed();
    expect(openPractice).toHaveBeenCalledTimes(1);
    expect(openStems).not.toHaveBeenCalled();
  });

  it('opens one tool when a row is tapped twice while the sheet leaves', () => {
    tap('Practice history');
    tap('Practice history');
    closed();
    expect(openPractice).toHaveBeenCalledTimes(1);
  });
});

describe('MoreToolsSheet with tools to download', () => {
  beforeEach(() => {
    render([tool(TOOL_ID.practiceHistory)], {
      kind: DOWNLOAD_OFFER.list,
      tools: TO_DOWNLOAD,
    });
  });

  it('lists hidden tools first, then To download', () => {
    expect(recorded.shown).toEqual([
      'Practice history',
      'section:To download',
      'Practice recorder',
      'Intonation trainer',
    ]);
  });

  it('shows each download with its size and summary', () => {
    const row = recorded.rows.find((r) => r.title === 'Practice recorder');
    expect([row?.icon, row?.subtitle, row?.status]).toEqual([
      'mic',
      '1.6 MB · Record with the click, play it back',
      'ready',
    ]);
  });

  it('opens the tool page once the sheet has closed', () => {
    tap('Intonation trainer');
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onOpenToolPage).not.toHaveBeenCalled();
    closed();
    expect(onOpenToolPage.mock.calls).toEqual([['trainer']]);
  });

  it('names where downloads come from', () => {
    expect(recorded.hints).toEqual([
      'To make one a Home tile, tap Edit on Home. Downloads come from Kitbag releases on GitHub.',
    ]);
  });
});

describe('MoreToolsSheet with downloads off', () => {
  beforeEach(() => {
    render([tool(TOOL_ID.practiceHistory)], {
      kind: DOWNLOAD_OFFER.off,
      tools: TO_DOWNLOAD,
    });
  });

  it('shows one quiet row in place of the list', () => {
    expect(recorded.shown).toEqual(['Practice history', '2 tools to download']);
    const quiet = recorded.rows[1];
    expect([quiet?.icon, quiet?.subtitle]).toEqual([
      'saveInto',
      'Downloads are off. See them in Settings.',
    ]);
    expect(recorded.hints).toEqual([
      'To make one a Home tile, tap Edit on Home.',
    ]);
  });

  it('opens Settings, Tools from the quiet row', () => {
    tap('2 tools to download');
    closed();
    expect(onOpenTools).toHaveBeenCalledTimes(1);
    expect(onOpenToolPage).not.toHaveBeenCalled();
  });
});
