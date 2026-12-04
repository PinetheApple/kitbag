import { size, textRoles, textStyle } from '@kitbag/core-design';
import {
  StyleSheet,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NOW } from '../logic/history.test-helper.ts';
import { ChoiceGrid } from './ChoiceGrid.tsx';
import { mount, unmountScreen } from './earTrainer.test-helper.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SEGMENTED_ROWS = 7;
const DISMISS = 'Close exercise';
const TAB_LABEL = textStyle(textRoles.segmentTab);

type Screen = Awaited<ReturnType<typeof mount>>;
type Node = Screen['root'];

function isHost(node: Node): boolean {
  return typeof node.type === 'string';
}

function segmentedRows(screen: Screen): Node[] {
  const sheet = screen.root.find(
    (node) =>
      isHost(node) &&
      node.props.onAccessibilityEscape !== undefined &&
      node.findAll((inner) => inner.props.accessibilityLabel === DISMISS)
        .length > 0,
  );
  const grids = new Set(
    sheet.findAllByType(ChoiceGrid).flatMap((grid) => grid.findAll(isHost)),
  );
  return sheet.findAll(
    (node) =>
      isHost(node) &&
      node.props.accessibilityRole === 'radiogroup' &&
      !grids.has(node),
  );
}

function optionSizes(row: Node) {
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
  it('draws every row at the tab size', async () => {
    const screen = await mount();
    await screen.press('Exercise: A major · notes. Change exercise');
    const rows = segmentedRows(screen);
    expect(rows.length).toBeGreaterThanOrEqual(SEGMENTED_ROWS);
    for (const row of rows) {
      const options = optionSizes(row);
      expect(options.length).toBeGreaterThan(0);
      for (const option of options)
        expect(option).toEqual({
          minHeight: size.segmentTabOption,
          fontSize: TAB_LABEL.fontSize,
          fontFamily: TAB_LABEL.fontFamily,
        });
    }
  });
});
