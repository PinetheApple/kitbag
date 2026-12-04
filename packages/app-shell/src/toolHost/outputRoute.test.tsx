/* eslint-disable @typescript-eslint/no-deprecated */
import type { OutputRoute } from '@kitbag/core-native';
import { createRouteLatencyStore } from '@kitbag/core-state';
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, expect, it } from 'vitest';

import { outputRouteOf } from './outputRoute.ts';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SPEAKER: OutputRoute = {
  id: 'speaker',
  name: '',
  kind: 'speaker',
  certain: true,
};
const EARBUDS: OutputRoute = {
  id: 'bt:earbuds',
  name: 'Earbuds',
  kind: 'bluetooth',
  certain: true,
};

let renderer: ReactTestRenderer | undefined;

afterEach(() => {
  act(() => {
    renderer?.unmount();
  });
  renderer = undefined;
});

async function watched() {
  let emit: (route: OutputRoute) => void = () => undefined;
  const routes = createRouteLatencyStore({
    list: () => Promise.resolve([]),
    save: () => Promise.resolve(),
    remove: () => Promise.resolve(),
    watchOutputRoute: (listener) => {
      emit = listener;
      return () => undefined;
    },
    applyLatency: () => undefined,
    appliedLatency: () => 0,
  });
  await routes.getState().start();
  const { useOnSpeaker } = outputRouteOf(routes);
  const seen: boolean[] = [];
  function Probe() {
    seen.push(useOnSpeaker());
    return null;
  }
  act(() => {
    renderer = create(<Probe />);
  });
  const route = (next: OutputRoute) => {
    act(() => {
      emit(next);
    });
  };
  return { seen, route };
}

it('reads the phone speaker from the live output route and follows changes', async () => {
  const { seen, route } = await watched();
  expect(seen.at(-1)).toBe(false);
  route(SPEAKER);
  expect(seen.at(-1)).toBe(true);
  route(EARBUDS);
  expect(seen.at(-1)).toBe(false);
});
