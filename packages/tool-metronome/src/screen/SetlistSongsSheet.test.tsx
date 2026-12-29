// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { entry } from '../logic/fixtures.test-helper.ts';

const SETLIST_ID = 4;
const NIGHT_BUS = 9;
const STEM_ITEM = 2;
const UNTIMED_ITEM = 3;
const KEPT_ONLY = 10;

const fake = vi.hoisted(() => ({
  openStemEntry: vi.fn(() => Promise.resolve(true)),
  stop: vi.fn(),
  absent: [] as unknown[],
}));

vi.mock('react-native', () => ({
  Pressable: 'Pressable',
  Text: 'Text',
  View: 'View',
}));
vi.mock('@kitbag/core-design', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  Badge: 'Badge',
  Button: 'Button',
  Sheet: 'Sheet',
  SheetHint: 'SheetHint',
  createThemedStyles: () => () => ({}),
}));
vi.mock('@kitbag/core-state', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  useLibrarySongs: () => ({
    songs: new Map(),
    stems: new Map([
      [NIGHT_BUS, { id: NIGHT_BUS, title: 'Night Bus' }],
      [KEPT_ONLY, { id: KEPT_ONLY, title: 'Hum' }],
    ]),
  }),
  useLibrary: (select: (state: unknown) => unknown) =>
    select({
      loaded: null,
      entries: {
        [SETLIST_ID]: [
          entry(1, 'Warm-up'),
          { kind: 'stem', item: { id: STEM_ITEM }, stemSetId: NIGHT_BUS },
          entry(UNTIMED_ITEM, 'Saved', null),
        ],
      },
      loadSong: vi.fn(),
      leaveSetlist: vi.fn(),
      openStemEntry: fake.openStemEntry,
    }),
  useMetronome: (select: (state: unknown) => unknown) =>
    select({ stop: fake.stop }),
  useAbsentPlayerList: () => fake.absent,
}));
vi.mock('./sheetStyles.ts', () => ({ useSheetStyles: () => ({}) }));
vi.mock('./UnsavedChanges.tsx', () => ({
  NowRowActions: () => null,
  UnsavedDot: () => null,
  useLoadedSongUnsaved: () => false,
}));

const { SetlistSongsSheet } = await import('./SetlistSongsSheet.tsx');

const onDismiss = vi.fn();
const onOpenStemSet = vi.fn();
const onOpenPlayerTool = vi.fn();
const STEMS_GONE = { kind: 'stems', tool: 'Stem songs' };

function mount(): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(
      createElement(SetlistSongsSheet, {
        visible: true,
        set: { id: SETLIST_ID, name: 'Gig', count: 2, position: undefined },
        bottomInset: 0,
        onDismiss,
        onOpenStemSet,
        onOpenPlayerTool,
      }),
    );
  });
  if (tree === undefined) throw new Error('not mounted');
  return tree;
}

async function press(handler: unknown): Promise<void> {
  await act(async () => {
    (handler as () => void)();
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  fake.absent = [];
});

const nodeText = (node: { props: { children?: unknown } }) =>
  node.props.children;

describe('a stem row in the setlist song list', () => {
  it('stops the click and opens the stem player only once the sheet has closed', async () => {
    const tree = mount();
    const row = tree.root.find(
      (node) =>
        node.type === ('Pressable' as never) &&
        node.props.accessibilityLabel === '2. Night Bus, stem song',
    );
    await press(row.props.onPress);
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(fake.openStemEntry).toHaveBeenCalledWith(STEM_ITEM, SETLIST_ID);
    expect(fake.stop).not.toHaveBeenCalled();
    expect(onOpenStemSet).not.toHaveBeenCalled();
    const sheet = tree.root.find((node) => node.type === ('Sheet' as never));
    await press(sheet.props.onClosed);
    expect(onOpenStemSet).toHaveBeenCalledWith(NIGHT_BUS);
    expect(fake.stop).toHaveBeenCalledOnce();
    const [stopped] = fake.stop.mock.invocationCallOrder;
    const [opened] = onOpenStemSet.mock.invocationCallOrder;
    expect(stopped).toBeLessThan(opened ?? 0);
  });
});

describe('a song that saves no tempo in the setlist song list', () => {
  it('reads as the song’s tempo and carries no stems badge', () => {
    const tree = mount();
    const row = tree.root.find(
      (node) =>
        node.type === ('Pressable' as never) &&
        node.props.accessibilityLabel === '3. Saved, Tempo from the song',
    );
    expect(row.findAll((node) => node.type === ('Badge' as never))).toEqual([]);
    expect(
      row.findAll(
        (node) =>
          node.type === ('Text' as never) &&
          node.props.children === 'Tempo from the song',
      ),
    ).toHaveLength(1);
  });
});

describe('a stem row while Stem songs is not installed', () => {
  const absentRow = (tree: ReactTestRenderer) =>
    tree.root.find(
      (node) =>
        node.type === ('Pressable' as never) &&
        node.props.accessibilityLabel ===
          '2. Night Bus, Install Stem songs to play',
    );

  it('keeps its place and badge and says how to play it', () => {
    fake.absent = [STEMS_GONE];
    const row = absentRow(mount());
    expect(
      row.findAll(
        (node) =>
          node.type === ('Text' as never) &&
          nodeText(node) === 'Install Stem songs to play',
      ),
    ).toHaveLength(1);
    expect(
      row.findAll((node) => node.type === ('Badge' as never)),
    ).toHaveLength(1);
  });

  it('replaces the stem song hint with why its entries are skipped', () => {
    fake.absent = [STEMS_GONE];
    const hints = mount()
      .root.findAll((node) => node.type === ('SheetHint' as never))
      .map(nodeText);
    expect(hints).toEqual([
      'Stem songs is not installed: Previous, Next and the end of a song skip its entries. Tap one to install Stem songs. 2 stem songs kept.',
    ]);
  });

  it('opens the tool page once the sheet has closed, and loads nothing', async () => {
    fake.absent = [STEMS_GONE];
    const tree = mount();
    await press(absentRow(tree).props.onPress);
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onOpenPlayerTool).not.toHaveBeenCalled();
    const sheet = tree.root.find((node) => node.type === ('Sheet' as never));
    await press(sheet.props.onClosed);
    expect(onOpenPlayerTool).toHaveBeenCalledExactlyOnceWith('stems');
    expect(fake.openStemEntry).not.toHaveBeenCalled();
    expect(onOpenStemSet).not.toHaveBeenCalled();
  });
});
