// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { MenuOpenTint, RowMore, ThemeProvider } from '@kitbag/core-design';
import type { LibrarySongRow } from '@kitbag/core-state';
import { act } from 'react';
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
  Badge: () => null,
  Icon: () => null,
  EllipsizedText: 'Text',
}));

vi.mock('@kitbag/core-state', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  songBadge: () => 'grid',
  useRowFailure: () => null,
  useRowFiles: () => null,
  useLiveStemPlayer: () => null,
  useLiveSongPlayer: () => null,
  useShownSong: () => null,
}));

const { LibraryRowView } = await import('./LibraryRowView.tsx');

const TITLE = 'A title';
const ROW = {
  kind: 'song',
  id: 1,
  title: TITLE,
  artist: '',
  durationSec: 30,
  bpm: 120,
  tempoCorrection: 'none',
} as unknown as LibrarySongRow;

function render(selected: boolean, onActions = vi.fn()): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(
      <ThemeProvider mode="dark">
        <LibraryRowView
          row={ROW}
          selected={selected}
          moving={false}
          onActions={onActions}
          onOpenStemSet={vi.fn()}
          onOpenSong={vi.fn()}
          onUnavailable={vi.fn()}
        />
      </ThemeProvider>,
    );
  });
  if (tree === undefined) throw new Error('not mounted');
  return tree;
}

describe('a Songs list row', () => {
  it('opens its actions sheet from the shared actions button', () => {
    const onActions = vi.fn();
    const more = render(false, onActions).root.findByType(RowMore);
    expect(more.props.subject).toBe(TITLE);
    act(() => {
      (more.props.onPress as () => void)();
    });
    expect(onActions).toHaveBeenCalledWith(ROW);
  });

  it('wears the shared row tint while its sheet is open', () => {
    expect(render(true).root.findByType(MenuOpenTint).props.visible).toBe(true);
  });
});
