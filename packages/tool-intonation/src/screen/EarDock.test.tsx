/* eslint-disable @typescript-eslint/no-deprecated */
import { size, ThemeProvider } from '@kitbag/core-design';
import { act } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { describe, expect, it } from 'vitest';

import { EarDock } from './EarDock.tsx';
import type { DrillPhase } from './useEarDrill.ts';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const ignore = (): void => undefined;

function dockButtons(phase: DrillPhase): ReactTestInstance[] {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = create(
      <ThemeProvider mode="dark">
        <EarDock
          phase={phase}
          canStart
          droneAbsence="switchedOff"
          bottomInset={0}
          onStart={ignore}
          onStop={ignore}
          onCheck={ignore}
          onNext={ignore}
        />
      </ThemeProvider>,
    );
  });
  if (renderer === undefined) throw new Error('dock did not mount');
  return renderer.root.findAll(
    (node) =>
      String(node.type) === 'Pressable' &&
      node.props.accessibilityRole === 'button',
  );
}

function styleOf(node: ReactTestInstance): ViewStyle {
  return StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>) ?? {};
}

function faceOf(button: ReactTestInstance): ReactTestInstance {
  const face = button.children[0];
  if (face === undefined || typeof face === 'string')
    throw new Error('button has no face');
  return face;
}

describe('Ear dock', () => {
  it('does not flex the lone Start button down to nothing in the column', () => {
    const [start] = dockButtons('idle');
    if (start === undefined) throw new Error('no Start');
    expect(styleOf(start).flex).toBeUndefined();
  });

  it.each<DrillPhase>(['idle', 'listening', 'result'])(
    'keeps every %s button at the sheet button height',
    (phase) => {
      const buttons = dockButtons(phase);
      expect(buttons.length).toBeGreaterThan(0);
      for (const button of buttons)
        expect(styleOf(faceOf(button)).minHeight).toBe(size.buttonSheet);
    },
  );
});
