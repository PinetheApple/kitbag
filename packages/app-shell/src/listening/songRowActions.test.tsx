// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import {
  libraryList,
  libraryMix,
  ThemeProvider,
  themes,
  withAlpha,
} from '@kitbag/core-design';
import type { LibrarySongRow } from '@kitbag/core-state';
import { act } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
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
const MORE_LABEL = `Actions for ${TITLE}`;
const ROW = {
  kind: 'song',
  id: 1,
  title: TITLE,
  artist: '',
  durationSec: 30,
  bpm: 120,
  tempoCorrection: 'none',
} as unknown as LibrarySongRow;

const ROW_TINT = withAlpha(themes.dark.color.text, libraryMix.selectedRow);

function moreButton(tree: ReactTestRenderer): ReactTestInstance {
  return tree.root.find(
    (node) =>
      node.type === ('Pressable' as never) &&
      node.props.accessibilityLabel === MORE_LABEL,
  );
}

function tints(tree: ReactTestRenderer): ReactTestInstance[] {
  return tree.root.findAll(
    (node) =>
      node.type === ('View' as never) &&
      StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>)
        ?.backgroundColor === ROW_TINT,
  );
}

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
  it('invokes the row actions handler from the shared actions button', () => {
    const onActions = vi.fn();
    const more = moreButton(render(false, onActions));
    expect(more.props.android_ripple).toEqual(
      expect.objectContaining({ radius: libraryList.moreWidth / 2 }),
    );
    act(() => {
      (more.props.onPress as () => void)();
    });
    expect(onActions).toHaveBeenCalledWith(ROW);
  });

  it('wears the shared row tint only while its sheet is open', () => {
    expect(tints(render(false))).toHaveLength(0);
    expect(tints(render(true))).toHaveLength(1);
  });
});
