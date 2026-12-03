// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { SheetHost, ThemeProvider, type ThemeMode } from '@kitbag/core-design';
import { act, type ReactElement } from 'react';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { afterEach } from 'vitest';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function textOf(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node;
  return node.children.map(textOf).join('');
}

let mounted: ReactTestRenderer | undefined;

afterEach(() => {
  if (mounted !== undefined) {
    const done = mounted;
    act(() => {
      done.unmount();
    });
  }
  mounted = undefined;
});

export async function mount(element: ReactElement, mode: ThemeMode = 'dark') {
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(
      <ThemeProvider mode={mode}>
        <SheetHost topInset={0}>{element}</SheetHost>
      </ThemeProvider>,
    );
    await tick();
  });
  if (renderer === undefined) throw new Error('screen did not mount');
  mounted = renderer;
  const root = renderer.root;
  const hosts = () => root.findAll((node) => typeof node.type === 'string');
  const texts = () =>
    hosts()
      .filter((node) => String(node.type) === 'Text')
      .map(textOf);
  const labelled = (label: string) =>
    hosts().filter((node) => node.props.accessibilityLabel === label);
  const byLabel = (label: string): ReactTestInstance => {
    const [found] = labelled(label);
    if (found === undefined) throw new Error(`no control labelled "${label}"`);
    return found;
  };
  const pressableWithText = (text: string): ReactTestInstance => {
    const node = hosts().find(
      (host) => String(host.type) === 'Text' && textOf(host) === text,
    );
    for (let at = node ?? null; at !== null; at = at.parent)
      if (typeof at.props.onPress === 'function') return at;
    throw new Error(`nothing pressable shows "${text}"`);
  };
  const fire = async (node: ReactTestInstance) => {
    await act(async () => {
      (node.props.onPress as () => unknown)();
      await tick();
    });
  };
  const adjust = async (
    label: string,
    actionName: 'increment' | 'decrement',
  ) => {
    const node = byLabel(label);
    await act(async () => {
      (
        node.props.onAccessibilityAction as (event: {
          nativeEvent: { actionName: string };
        }) => void
      )({ nativeEvent: { actionName } });
      await tick();
    });
  };
  const run = async (effect: () => void) => {
    await act(async () => {
      effect();
      await tick();
    });
  };
  return {
    root,
    texts,
    has: (text: string) => texts().includes(text),
    labelled,
    byLabel,
    press: (label: string) => fire(byLabel(label)),
    tap: (text: string) => fire(pressableWithText(text)),
    adjust,
    run,
  };
}
