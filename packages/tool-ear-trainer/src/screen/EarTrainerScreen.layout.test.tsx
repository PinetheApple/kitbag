import { space } from '@kitbag/core-design';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NOW } from '../logic/history.test-helper.ts';
import { flush, mount, unmountScreen } from './earTrainer.test-helper.tsx';
import { DRONE_LEAD_MS } from './sounds.ts';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const PICK_FIFTH = 0.6;
const WRONG_LABEL = '4, D';

type Screen = Awaited<ReturnType<typeof mount>>;

function bodyContent(screen: Screen): ViewStyle {
  const body = screen.byLabel('Exercise: A major · notes. Change exercise');
  let node = body.parent;
  while (node !== null && String(node.type) !== 'ScrollView')
    node = node.parent;
  if (node === null) throw new Error('no scroll body');
  return (
    StyleSheet.flatten(
      node.props.contentContainerStyle as StyleProp<ViewStyle>,
    ) ?? {}
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(Math, 'random').mockReturnValue(PICK_FIFTH);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  unmountScreen();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Ear trainer answer grid above the dock', () => {
  it('keeps the design screen padding under the grid when idle', async () => {
    const screen = await mount();
    expect(bodyContent(screen).paddingBottom).toBe(space.screenInset);
  });

  it('keeps it while asking and after a wrong answer', async () => {
    const screen = await mount();
    await screen.press('Start');
    await flush(DRONE_LEAD_MS);
    expect(bodyContent(screen).paddingBottom).toBe(space.screenInset);
    await screen.press(WRONG_LABEL);
    expect(bodyContent(screen).paddingBottom).toBe(space.screenInset);
  });
});
