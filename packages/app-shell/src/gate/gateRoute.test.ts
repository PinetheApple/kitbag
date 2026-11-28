import { createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HOME_ROUTE } from '@/home/toolRoutes';

const router = vi.hoisted(() => ({
  dismissTo: vi.fn<(href: string) => void>(),
}));

vi.mock('expo-router', () => ({
  useRouter: () => router,
  useFocusEffect: (effect: () => void) => {
    effect();
  },
}));

vi.mock('@/gate/GateScreen', () => ({
  GateScreen: () => createElement('main', null, 'gate'),
}));

const { default: GateRoute } = await import('@/app/gate.tsx');
const { default: NotFoundRoute } = await import('@/app/+not-found.tsx');

function render(route: FunctionComponent, dev: boolean) {
  vi.stubGlobal('__DEV__', dev);
  return renderToStaticMarkup(createElement(route));
}

beforeEach(() => {
  router.dismissTo.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('unknown route', () => {
  it.each([true, false])(
    'renders nothing and dismisses to Home when __DEV__ is %s',
    (dev) => {
      expect(render(NotFoundRoute, dev)).toBe('');
      expect(router.dismissTo).toHaveBeenCalledExactlyOnceWith(HOME_ROUTE);
    },
  );
});

describe('gate route', () => {
  it('renders the gate screen in a development build', () => {
    expect(render(GateRoute, true)).toBe('<main>gate</main>');
    expect(router.dismissTo).not.toHaveBeenCalled();
  });

  it('lands where an unknown route lands in a release build', () => {
    expect(render(GateRoute, false)).toBe(render(NotFoundRoute, false));
    expect(router.dismissTo.mock.calls).toEqual([[HOME_ROUTE], [HOME_ROUTE]]);
  });
});
