import {
  StyleSheet,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NOW } from '../logic/history.test-helper.ts';
import { INSTRUMENT_LABEL, SESSION_INTRO_LABEL } from './earText.ts';
import { mount, unmountScreen } from './earTrainer.test-helper.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SHEET_ROWS = [
  'Mode',
  'Reference',
  'Questions',
  'Labels',
  'Session',
  SESSION_INTRO_LABEL,
] as const;

type Screen = Awaited<ReturnType<typeof mount>>;
type Node = ReturnType<Screen['byLabel']>;

function isHost(node: Node): boolean {
  return typeof node.type === 'string';
}

function rootOf(node: Node): Node {
  let top = node;
  while (top.parent !== null) top = top.parent;
  return top;
}

function group(screen: Screen, label: string): Node {
  const found = rootOf(screen.byLabel('Done')).findAll(
    (node) =>
      isHost(node) &&
      node.props.accessibilityRole === 'radiogroup' &&
      node.props.accessibilityLabel === label,
  )[0];
  if (found === undefined) throw new Error(`no row labelled "${label}"`);
  return found;
}

function rowSize(row: Node) {
  return row
    .findAll((node) => isHost(node) && node.props.accessibilityRole === 'radio')
    .map((option) => {
      const [face] = option.findAll(
        (node) => isHost(node) && String(node.type) === 'View',
      );
      const [label] = option.findAll(
        (node) => isHost(node) && String(node.type) === 'Text',
      );
      const faceStyle =
        StyleSheet.flatten(face?.props.style as StyleProp<ViewStyle>) ?? {};
      const labelStyle =
        StyleSheet.flatten(label?.props.style as StyleProp<TextStyle>) ?? {};
      return {
        minHeight: faceStyle.minHeight,
        fontSize: labelStyle.fontSize,
        fontFamily: labelStyle.fontFamily,
      };
    });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  unmountScreen();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Exercise sheet segmented rows', () => {
  it('draws every row at the Instrument row size', async () => {
    const screen = await mount();
    await screen.press('Exercise: A major · notes. Change exercise');
    const [instrument] = rowSize(group(screen, INSTRUMENT_LABEL));
    if (instrument === undefined) throw new Error('no instrument option');
    expect(instrument.minHeight).toBeDefined();
    for (const label of SHEET_ROWS) {
      const options = rowSize(group(screen, label));
      expect(options.length).toBeGreaterThan(0);
      for (const option of options) expect(option).toEqual(instrument);
    }
  });
});
