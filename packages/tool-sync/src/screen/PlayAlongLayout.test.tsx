// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { space, textRoles } from '@kitbag/core-design';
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
const display = vi.hoisted(() => ({ scaled: false, iconScale: 1 }));
const SCALED_ICON = 1.5;

vi.mock('react-native', () => ({
  View: 'View',
  Text: 'Text',
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  Linking: { openURL: () => Promise.resolve() },
}));

vi.mock('@kitbag/core-design', async (original) => {
  const theme = {
    color: new Proxy({}, { get: (_, name) => String(name) }),
    accentInk: 'accent',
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

const { BpmCard } = await import('./BpmCard.tsx');
const { SET_TEMPO_HINT, TEMPO_SHEET_A11Y_HINT, TYPE_TEMPO_HINT, tempoLine } =
  await import('../logic/tempoLine.ts');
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

const TAPPED_LINE = tempoLine({
  bpm: BPM,
  source: BPM_SOURCE.tap,
  tried: [],
  looking: false,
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

const NO_LOOKUP = { bpm: null, source: null, tried: [], looking: false };
const CARD_STATES: readonly [string, number | null, TempoLine, boolean][] = [
  ['no tempo yet', null, tempoLine(NO_LOOKUP), false],
  [
    'looking up',
    null,
    tempoLine({ ...NO_LOOKUP, tried: [BPM_SOURCE.library], looking: true }),
    false,
  ],
  [
    'not found',
    null,
    tempoLine({ ...NO_LOOKUP, tried: [BPM_SOURCE.library] }),
    false,
  ],
  [
    'set',
    BPM,
    tempoLine({ ...NO_LOOKUP, bpm: BPM, source: BPM_SOURCE.library }),
    false,
  ],
  ['locked', BPM, TAPPED_LINE, false],
  [
    'a new track',
    BPM,
    tempoLine({ ...NO_LOOKUP, bpm: BPM, source: BPM_SOURCE.manual }),
    true,
  ],
];

function hintRow(root: ReactTestInstance): ReactTestInstance {
  const row = root.findByProps({ children: TYPE_TEMPO_HINT }).parent;
  if (row === null) throw new Error('hint text has no row');
  return row;
}

beforeEach(() => {
  display.scaled = false;
  display.iconScale = 1;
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
    const side = root.findByProps({ children: 'BPM' }).parent?.parent;
    const top = root.findByType('Pressable' as never);
    expect(flat(side?.props.style).flexBasis).toBe('100%');
    expect(flat(top.props.style).flexWrap).toBe('wrap');
  });

  it('keeps the BPM line beside the numeral at font 1.0', () => {
    const side = bpmCard().findByProps({ children: 'BPM' }).parent?.parent;
    expect(flat(side?.props.style).flexBasis).toBeUndefined();
  });
});

describe('the type-in hint on the BPM card', () => {
  it.each(CARD_STATES)(
    'shows under the source line when %s',
    (_, bpm, line, newTrack) => {
      const root = bpmCard(line, bpm, newTrack);
      const side = root.findByProps({ children: 'BPM' }).parent?.parent;
      const rows = side?.children ?? [];
      const row = hintRow(root);
      expect(rows.at(-1)).toBe(row);
      expect(textOf(rows.at(-2) ?? '')).toBe(line.lead + line.rung + line.tail);
    },
  );

  it('keeps the set-it prompt above the hint while nothing has been tried', () => {
    const root = bpmCard(tempoLine(NO_LOOKUP), null);
    const side = root.findByProps({ children: 'BPM' }).parent?.parent;
    const shown = (side?.children ?? []).slice(1).map(textOf);
    expect(shown).toEqual([SET_TEMPO_HINT, TYPE_TEMPO_HINT]);
  });

  it('leads with the edit glyph in the accent ink, scaled with the text', () => {
    display.iconScale = SCALED_ICON;
    const icon = hintRow(bpmCard()).findByType('Icon' as never);
    expect(icon.props).toMatchObject({
      name: 'edit',
      size: 'action',
      color: 'accent',
      scale: SCALED_ICON,
    });
  });

  it('tells a screen reader the sheet can type, tap, halve or double', () => {
    const top = bpmCard().findByType('Pressable' as never);
    expect(top.props.accessibilityHint).toBe(TEMPO_SHEET_A11Y_HINT);
    expect(TEMPO_SHEET_A11Y_HINT).toBe(
      'Opens the tempo sheet to type, tap, halve or double it',
    );
    expect(top.props.accessibilityLabel).toBe(
      `Tempo ${String(BPM)} BPM. from tap tempo`,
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
