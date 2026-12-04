// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { MenuOpenTint, RowMore, ThemeProvider } from '@kitbag/core-design';
import type { PracticeSessionListing } from '@kitbag/core-db';
import { act, type ReactNode } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  View: 'View',
  Pressable: 'Pressable',
  Text: 'Text',
}));

vi.mock('@kitbag/core-design', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  Icon: () => null,
  EllipsizedText: 'Text',
  SwipeDeleteRow: ({ children }: { readonly children: ReactNode }) => children,
}));

const { SessionRow } = await import('./SessionRow.tsx');

const TITLE = 'Morning scales';
const SESSION = { uuid: 's-1' } as unknown as PracticeSessionListing;

function render(selected: boolean, onActions = vi.fn()): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(
      <ThemeProvider mode="dark">
        <SessionRow
          session={SESSION}
          text={{ title: TITLE, subtitle: 'Metronome' }}
          length="12 min"
          selected={selected}
          swipe="left"
          onOpen={vi.fn()}
          onActions={onActions}
          onDelete={vi.fn()}
        />
      </ThemeProvider>,
    );
  });
  if (tree === undefined) throw new Error('not mounted');
  return tree;
}

describe('a practice history session row', () => {
  it('opens its actions sheet from the shared actions button', () => {
    const onActions = vi.fn();
    const more = render(false, onActions).root.findByType(RowMore);
    expect(more.props.subject).toBe(TITLE);
    act(() => {
      (more.props.onPress as () => void)();
    });
    expect(onActions).toHaveBeenCalledWith(SESSION);
  });

  it('wears the shared row tint while its sheet is open', () => {
    expect(render(true).root.findByType(MenuOpenTint).props.visible).toBe(true);
  });
});
