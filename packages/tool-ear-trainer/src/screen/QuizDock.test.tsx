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
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';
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

function idleDock(phase: Phase): ReactTestRenderer {
  return render(
    <QuizDock
      phase={phase}
      hint={HINT}
      bottomInset={0}
      onStart={ignore}
      onEnd={ignore}
      onNext={ignore}
    />,
  );
}

describe('Ear trainer dock hint', () => {
  it.each<Phase>(['idle', 'done'])(
    'uses the shared dock hint style when %s',
    (phase) => {
      const style = hintStyle(idleDock(phase).root);
      expect(style).toEqual(dockHintStyle());
      expect(style.fontSize).toBe(textRoles.sheetHint.size);
      expect(style.lineHeight).toBe(textRoles.sheetHint.size * lineRatio.hint);
      expect(style.paddingHorizontal).toBe(space.dockHintInset);
      expect(style.textAlign).toBeUndefined();
    },
  );

  it('keeps the Start button at the sheet button height', () => {
    const [button] = idleDock('idle').root.findAll(
      (node) =>
        String(node.type) === 'Pressable' &&
        node.props.accessibilityRole === 'button',
    );
    const face = button?.children[0];
    if (face === undefined || typeof face === 'string')
      throw new Error('no button face');
    expect(flat(face.props.style as StyleProp<TextStyle>).minHeight).toBe(
      size.buttonSheet,
    );
  });
});
