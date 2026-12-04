/* eslint-disable @typescript-eslint/no-deprecated */
import {
  DockHint,
  lineRatio,
  size,
  space,
  textRoles,
  ThemeProvider,
} from '@kitbag/core-design';
import { act, type ReactElement } from 'react';
import {
  StyleSheet,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { describe, expect, it } from 'vitest';

import type { Phase } from '../logic/session.ts';
import { QuizDock } from './QuizDock.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const HINT = 'Plays the drone, then the first note.';
const ignore = (): void => undefined;

function render(element: ReactElement): ReactTestRenderer {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = create(<ThemeProvider mode="dark">{element}</ThemeProvider>);
  });
  if (renderer === undefined) throw new Error('did not mount');
  return renderer;
}

function flat(style: StyleProp<TextStyle>): TextStyle {
  return StyleSheet.flatten(style) ?? {};
}

function hintStyle(root: ReactTestInstance): TextStyle {
  const hint = root.findAll(
    (node) => String(node.type) === 'Text' && node.props.children === HINT,
  )[0];
  if (hint === undefined) throw new Error('no hint');
  return flat(hint.props.style as StyleProp<TextStyle>);
}

function dockHintStyle(): TextStyle {
  return hintStyle(render(<DockHint>{HINT}</DockHint>).root);
}

function dock(phase: Phase): ReactTestRenderer {
  return render(
    <QuizDock
      phase={phase}
      introducing={false}
      hint={HINT}
      bottomInset={0}
      onStart={ignore}
      onEnd={ignore}
      onNext={ignore}
      onSkipIntro={ignore}
    />,
  );
}

describe('Ear trainer dock hint', () => {
  it.each<Phase>(['idle', 'done'])(
    'uses the shared dock hint style when %s',
    (phase) => {
      const style = hintStyle(dock(phase).root);
      expect(style).toEqual(dockHintStyle());
      expect(style.fontSize).toBe(textRoles.sheetHint.size);
      expect(style.lineHeight).toBe(textRoles.sheetHint.size * lineRatio.hint);
      expect(style.paddingHorizontal).toBe(space.dockHintInset);
      expect(style.textAlign).toBeUndefined();
    },
  );
});

const COLUMN_PHASES: readonly Phase[] = ['idle', 'asking', 'right', 'done'];
const ALL_PHASES: readonly Phase[] = [...COLUMN_PHASES, 'wrong'];

function buttons(root: ReactTestInstance): ReactTestInstance[] {
  return root.findAll(
    (node) =>
      String(node.type) === 'Pressable' &&
      node.props.accessibilityRole === 'button',
  );
}

function viewStyle(node: ReactTestInstance): ViewStyle {
  return StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>) ?? {};
}

function faceOf(button: ReactTestInstance): ReactTestInstance {
  const face = button.children[0];
  if (face === undefined || typeof face === 'string')
    throw new Error('no button face');
  return face;
}

describe('Ear trainer dock layout', () => {
  it.each(COLUMN_PHASES)(
    'does not flex the lone %s button down to nothing in the column',
    (phase) => {
      const found = buttons(dock(phase).root);
      expect(found).toHaveLength(1);
      for (const button of found) {
        expect(viewStyle(button).flex).toBeUndefined();
        expect(viewStyle(faceOf(button)).flexGrow).toBeUndefined();
      }
    },
  );

  it.each(ALL_PHASES)('keeps every %s button at the sheet height', (phase) => {
    const found = buttons(dock(phase).root);
    expect(found.length).toBeGreaterThan(0);
    for (const button of found)
      expect(viewStyle(faceOf(button)).minHeight).toBe(size.buttonSheet);
  });

  it('draws the design dock across the screen edge to edge', () => {
    const [outer] = dock('idle').root.findAll(
      (node) => String(node.type) === 'View',
    );
    if (outer === undefined) throw new Error('no dock');
    expect(viewStyle(outer)).toMatchObject({
      gap: space.controlGap,
      paddingTop: space.sectionGap,
      paddingHorizontal: space.screenInset,
      borderTopWidth: size.stroke,
    });
  });
});
