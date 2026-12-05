// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, createElement, type ReactNode } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { entry, summary } from '../logic/fixtures.test-helper.ts';

const SETLIST_ID = 4;
const REMOVED_ITEM = 3;

const stage = vi.hoisted(() => ({
  entries: [] as unknown[],
  index: 0,
}));

vi.mock('react-native', () => ({
  Pressable: 'Pressable',
  Text: 'Text',
  View: 'View',
}));
vi.mock('@kitbag/core-design', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  AppBar: (props: { readonly children?: ReactNode }) => props.children,
  BarIconButton: 'BarIconButton',
  Icon: 'Icon',
  createThemedStyles: () => () => ({}),
  useTheme: () => ({ accentInk: 'accent' }),
}));
vi.mock('@kitbag/core-state', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  useStemSongs: () => new Map(),
  useLibrary: (select: (state: unknown) => unknown) =>
    select({
      setlists: [summary(SETLIST_ID, 'Gig', true, stage.entries.length)],
      entries: { [SETLIST_ID]: stage.entries },
      presets: [],
      loaded: {
        presetId: REMOVED_ITEM,
        itemId: REMOVED_ITEM,
        setlistId: SETLIST_ID,
        index: stage.index,
      },
    }),
}));
vi.mock('./SetlistSongsSheet.tsx', () => ({ SetlistSongsSheet: () => null }));
vi.mock('./LoadedSongSheet.tsx', () => ({ LoadedSongSheet: () => null }));
vi.mock('./UnsavedChanges.tsx', () => ({
  UnsavedDot: () => null,
  useLoadedSongUnsaved: () => false,
}));
vi.mock('./useStepSong.ts', () => ({ useStepSong: () => vi.fn() }));

const { MetronomeAppBar } = await import('./MetronomeAppBar.tsx');
const { ENTRY_KIND, REPEAT, repeatStore, setAbsentPlayers } =
  await import('@kitbag/core-state');

function stepKeys() {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(createElement(MetronomeAppBar, { bottomInset: 0 }));
  });
  return tree?.root.findAll((node) => node.type === ('BarIconButton' as never));
}

function stepLabels(): Record<string, string> {
  return Object.fromEntries(
    (stepKeys() ?? []).map((key) => [
      key.props.icon as string,
      key.props.label as string,
    ]),
  );
}

function stepButtons(): Record<string, boolean> {
  const buttons = stepKeys();
  return Object.fromEntries(
    (buttons ?? []).map((button) => [
      button.props.icon as string,
      button.props.disabled as boolean,
    ]),
  );
}

describe('the stage bar after the on-stage song is removed', () => {
  it('disables Next when the removed song was the last', () => {
    stage.entries = [entry(1, 'A'), entry(2, 'B')];
    stage.index = 2;
    expect(stepButtons()).toEqual({ previous: false, next: true });
  });

  it('keeps Next for the song that took the removed one’s place', () => {
    stage.entries = [entry(1, 'A'), entry(2, 'B')];
    stage.index = 1;
    expect(stepButtons()).toEqual({ previous: false, next: false });
  });
});

describe('the stage bar keys', () => {
  it('draws Previous and Next as filled keys', () => {
    stage.entries = [entry(1, 'A'), entry(2, 'B'), entry(3, 'C')];
    stage.index = 1;
    expect(
      (stepKeys() ?? []).map(
        (key) => [key.props.icon, key.props.filled] as const,
      ),
    ).toEqual([
      ['previous', true],
      ['next', true],
    ]);
  });

  it('disables Previous on the first song and Next on the last', () => {
    stage.entries = [entry(REMOVED_ITEM, 'A'), entry(4, 'B')];
    stage.index = 0;
    expect(stepButtons()).toEqual({ previous: true, next: false });
    stage.entries = [entry(4, 'A'), entry(REMOVED_ITEM, 'B')];
    stage.index = 1;
    expect(stepButtons()).toEqual({ previous: false, next: true });
  });
});

describe('the stage bar keys under Repeat all', () => {
  afterEach(() => {
    repeatStore.setState({ mode: REPEAT.off });
  });

  it('keeps Previous on the first song and Next on the last', () => {
    repeatStore.setState({ mode: REPEAT.all });
    stage.entries = [entry(REMOVED_ITEM, 'A'), entry(4, 'B')];
    stage.index = 0;
    expect(stepButtons()).toEqual({ previous: false, next: false });
    stage.entries = [entry(4, 'A'), entry(REMOVED_ITEM, 'B')];
    stage.index = 1;
    expect(stepButtons()).toEqual({ previous: false, next: false });
  });
});

describe('the stage bar keys while Stem songs is not installed', () => {
  const stem = (itemId: number) => ({
    kind: ENTRY_KIND.stem,
    item: { id: itemId },
    stemSetId: itemId,
  });

  afterEach(() => {
    setAbsentPlayers([]);
  });

  it('names the next song that can play, past the absent one', () => {
    setAbsentPlayers([{ kind: 'stems', tool: 'Stem songs' }]);
    stage.entries = [entry(REMOVED_ITEM, 'A'), stem(5), entry(4, 'C')];
    stage.index = 0;
    expect(stepLabels().next).toBe('Next song, C');
    expect(stepButtons()).toEqual({ previous: true, next: false });
  });

  it('disables Next when only absent songs are left', () => {
    setAbsentPlayers([{ kind: 'stems', tool: 'Stem songs' }]);
    stage.entries = [stem(5), entry(REMOVED_ITEM, 'A'), stem(6)];
    stage.index = 1;
    expect(stepButtons()).toEqual({ previous: true, next: true });
  });
});
