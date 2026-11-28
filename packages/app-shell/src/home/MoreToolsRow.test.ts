import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Props = Record<string, unknown> & { readonly children?: ReactNode };

const rendered = vi.hoisted(() => [] as Props[]);

vi.mock('@kitbag/core-design', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  ToolRow: (props: Props) => {
    rendered.push(props);
    return null;
  },
}));

const { MoreToolsRow } = await import('./MoreToolsRow.tsx');

describe('MoreToolsRow', () => {
  beforeEach(() => {
    rendered.length = 0;
  });

  it('shows nothing when the sheet would have nothing to list', () => {
    renderToStaticMarkup(
      createElement(MoreToolsRow, { subtitle: null, onPress: vi.fn() }),
    );
    expect(rendered).toEqual([]);
  });

  it('shows its subtitle and opens the sheet', () => {
    const onPress = vi.fn();
    renderToStaticMarkup(
      createElement(MoreToolsRow, {
        subtitle: '1 tool · 4 to download',
        onPress,
      }),
    );
    expect(rendered).toHaveLength(1);
    expect(rendered[0]?.title).toBe('More tools');
    expect(rendered[0]?.icon).toBe('moreTools');
    expect(rendered[0]?.subtitle).toBe('1 tool · 4 to download');
    expect(rendered[0]?.onPress).toBe(onPress);
  });
});
