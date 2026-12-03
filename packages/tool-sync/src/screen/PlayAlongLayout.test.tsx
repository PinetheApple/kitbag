// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import {
  iconSizes,
  rowLineHeight,
  space,
  textRoles,
} from '@kitbag/core-design';
import { BPM_SOURCE } from '@kitbag/core-state';
import { act, createElement, type ReactElement, type ReactNode } from 'react';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TempoLine } from '../logic/tempoLine.ts';

type Props = Record<string, unknown> & { readonly children?: ReactNode };
type Style = Record<string, unknown>;

const BPM = 95;
const display = vi.hoisted(() => ({
  scaled: false,
  iconScale: 1,
  fontScale: 1,
}));
const ACCENT_INK = vi.hoisted(() => 'accentDeep');
const SCALED_ICON = 1.5;
const SCALED_FONT = 2;
const TAP_COUNT = 7;

vi.mock('react-native', () => ({
  View: 'View',
  Text: 'Text',
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  Linking: { openURL: () => Promise.resolve() },
  useWindowDimensions: () => ({ fontScale: display.fontScale }),
}));

vi.mock('@kitbag/core-design', async (original) => {
  const theme = {
    color: new Proxy({}, { get: (_, name) => String(name) }),
    accentInk: ACCENT_INK,
  };
  const pass = (props: Props) => props.children;
  return {
    ...(await original<Record<string, unknown>>()),
    createThemedStyles: (factory: (t: typeof theme) => unknown) => () =>
      factory(theme),
    useTheme: () => theme,
    useTextScaled: () => display.scaled,
    useTextIconScale: () => display.iconScale,
    textStyle: (role: { readonly size: number }) => ({ fontSize: role.size }),
    Card: pass,
    Badge: 'Badge',
    Button: 'Button',
    Icon: 'Icon',
    DrawnFigures: 'DrawnFigures',
    AppBar: 'AppBar',
    Chip: 'Chip',
    StatusPill: 'StatusPill',
    KeyBadge: 'KeyBadge',
    CHIP_HEIGHT: 0,
    libraryList: {},
    unshared: (gap: number) => gap,
  };
});

const { BpmCard, TYPE_TEMPO_HINT } = await import('./BpmCard.tsx');
const { SET_TEMPO_HINT, tempoLine } = await import('../logic/tempoLine.ts');
const { PermissionExplainer } = await import('./PermissionExplainer.tsx');
const { PlayAlongAppBar } = await import('./PlayAlongAppBar.tsx');

function mount(element: ReactElement): ReactTestInstance {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(element);
  });
  if (tree === undefined) throw new Error('nothing rendered');
  return tree.root;
}

function flat(style: unknown): Style {
  if (Array.isArray(style))
    return Object.assign({}, ...style.map(flat)) as Style;
  return typeof style === 'object' && style !== null ? (style as Style) : {};
}

function textOf(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node;
  return node.children.map(textOf).join('');
}

const NO_LOOKUP = { bpm: null, source: null, tried: [], looking: false };
const TAPPED_LINE = tempoLine({
  ...NO_LOOKUP,
  bpm: BPM,
  source: BPM_SOURCE.tap,
});
const GET_SONG_BPM_LINE = tempoLine({
  ...NO_LOOKUP,
  bpm: BPM,
  source: BPM_SOURCE.getSongBpm,
});

function bpmCard(
  line = TAPPED_LINE,
  bpm: number | null = BPM,
  newTrack = false,
): ReactTestInstance {
  return mount(
    createElement(BpmCard, { bpm, line, newTrack, onOpenTempo: vi.fn() }),
  );
}

interface CardState {
  readonly name: string;
  readonly bpm: number | null;
  readonly line: TempoLine;
  readonly newTrack: boolean;
}

const CARD_STATES: readonly CardState[] = [
  {
    name: 'no tempo yet',
    bpm: null,
    line: tempoLine(NO_LOOKUP),
    newTrack: false,
  },
  {
    name: 'looking up',
    bpm: null,
    line: tempoLine({
      ...NO_LOOKUP,
      tried: [BPM_SOURCE.library],
      looking: true,
    }),
    newTrack: false,
  },
  {
    name: 'not found',
    bpm: null,
    line: tempoLine({ ...NO_LOOKUP, tried: [BPM_SOURCE.library] }),
    newTrack: false,
  },
  {
    name: 'set from the library',
    bpm: BPM,
    line: tempoLine({ ...NO_LOOKUP, bpm: BPM, source: BPM_SOURCE.library }),
    newTrack: false,
  },
  {
    name: 'set from GetSongBPM',
    bpm: BPM,
    line: GET_SONG_BPM_LINE,
    newTrack: false,
  },
  {
    name: 'set from your taps',
    bpm: BPM,
    line: tempoLine({
      ...NO_LOOKUP,
      bpm: BPM,
      source: BPM_SOURCE.tap,
      tapCount: TAP_COUNT,
    }),
    newTrack: false,
  },
  {
    name: 'offering the library grid',
    bpm: BPM,
    line: tempoLine({
      ...NO_LOOKUP,
      bpm: BPM,
      source: BPM_SOURCE.library,
      offered: true,
    }),
    newTrack: false,
  },
  {
    name: 'on a new track',
    bpm: BPM,
    line: tempoLine({ ...NO_LOOKUP, bpm: BPM, source: BPM_SOURCE.manual }),
    newTrack: true,
  },
];

function parentOf(node: ReactTestInstance): ReactTestInstance {
  if (node.parent === null) throw new Error('node has no parent');
  return node.parent;
}

function sideColumn(root: ReactTestInstance): ReactTestInstance {
  return parentOf(parentOf(root.findByProps({ children: 'BPM' })));
}

function hintRow(root: ReactTestInstance): ReactTestInstance {
  return parentOf(root.findByProps({ children: TYPE_TEMPO_HINT }));
}

beforeEach(() => {
  display.scaled = false;
  display.iconScale = 1;
  display.fontScale = 1;
});

describe('the BPM card', () => {
  it('lays the numeral out with the Text that draws it, so the box grows with the font scale', () => {
    const root = bpmCard();
    const numeral = root.findByProps({ children: String(BPM) });
    expect(numeral.type).toBe('Text');
    const style = flat(numeral.props.style);
    expect(style.fontSize).toBe(textRoles.tempoNumeralTight.size);
    expect(style.height).toBeUndefined();
    expect(style.lineHeight).toBeUndefined();
    expect(root.findAllByType('DrawnFigures' as never)).toEqual([]);
  });

  it('puts the BPM line under the numeral above font 1.0', () => {
    display.scaled = true;
    const root = bpmCard();
    const top = root.findByType('Pressable' as never);
    expect(flat(sideColumn(root).props.style).flexBasis).toBe('100%');
    expect(flat(top.props.style).flexWrap).toBe('wrap');
  });

  it('keeps the BPM line beside the numeral at font 1.0', () => {
    expect(flat(sideColumn(bpmCard()).props.style).flexBasis).toBeUndefined();
  });
});

describe('the type-in hint on the BPM card', () => {
  it.each(CARD_STATES)(
    'shows under the source line when $name',
    ({ bpm, line, newTrack }) => {
      const root = bpmCard(line, bpm, newTrack);
      const rows = sideColumn(root).children;
      expect(rows.slice(-2).map(textOf)).toEqual([
        line.lead + line.rung + line.tail,
        TYPE_TEMPO_HINT,
      ]);
      const last = rows.at(-1);
      if (last === undefined || typeof last === 'string')
        throw new Error('no hint row');
      expect(last.findByType('Icon' as never).props.name).toBe('edit');
    },
  );

  it('keeps the set-it prompt above the hint while nothing has been tried', () => {
    const shown = sideColumn(bpmCard(tempoLine(NO_LOOKUP), null))
      .children.slice(1)
      .map(textOf);
    expect(shown).toEqual([SET_TEMPO_HINT, TYPE_TEMPO_HINT]);
  });

  it('puts the GetSongBPM credit link after the hint', () => {
    const root = bpmCard(GET_SONG_BPM_LINE);
    const texts = root
      .findAll((node) => String(node.type) === 'Text')
      .map(textOf);
    const link = textOf(root.findByProps({ accessibilityRole: 'link' }));
    const order = ['via GetSongBPM', TYPE_TEMPO_HINT, link].map((shown) =>
      texts.indexOf(shown),
    );
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('leads with the edit glyph in the accent ink, scaled with the text', () => {
    display.iconScale = SCALED_ICON;
    const icon = hintRow(bpmCard()).findByType('Icon' as never);
    expect(icon.props).toMatchObject({
      name: 'edit',
      size: 'action',
      color: ACCENT_INK,
      scale: SCALED_ICON,
    });
  });

  it('centres the glyph on the first line of the hint', () => {
    display.fontScale = SCALED_FONT;
    display.iconScale = SCALED_ICON;
    const row = hintRow(bpmCard());
    const glyph = parentOf(row.findByType('Icon' as never));
    expect(flat(row.props.style).alignItems).toBe('flex-start');
    expect(flat(glyph.props.style).marginTop).toBe(
      (rowLineHeight.subtitle * SCALED_FONT - iconSizes.action * SCALED_ICON) /
        2,
    );
  });

  it('tells a screen reader the sheet can type, tap, halve or double', () => {
    const top = bpmCard().findByType('Pressable' as never);
    expect(top.props.accessibilityHint).toBe(
      'Opens the tempo sheet to type, tap, halve or double it',
    );
  });
});

describe('the access explainer', () => {
  it('insets its cards, buttons and hint by the screen inset', () => {
    const root = mount(
      createElement(PermissionExplainer, {
        stillOff: true,
        onOpenAccess: vi.fn(),
        onNotNow: vi.fn(),
      }),
    );
    const scroll = root.findByType('ScrollView' as never);
    expect(flat(scroll.props.contentContainerStyle).paddingHorizontal).toBe(
      space.screenInset,
    );
  });
});

describe('the source chip above font 1.0', () => {
  it('sits on its own line at the screen inset', () => {
    display.scaled = true;
    const root = mount(
      createElement(PlayAlongAppBar, {
        onBack: vi.fn(),
        onMenu: null,
        source: {
          appLabel: 'Spotify',
          count: 2,
          greyed: false,
          onPress: vi.fn(),
        },
      }),
    );
    let line = root.findByType('Chip' as never).parent;
    while (line !== null && flat(line.props.style).paddingBottom === undefined)
      line = line.parent;
    expect(flat(line?.props.style).paddingHorizontal).toBe(space.screenInset);
  });
});
