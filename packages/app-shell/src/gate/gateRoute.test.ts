import { createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HOME_ROUTE } from '@/home/toolRoutes';

const router = vi.hoisted(() => ({
  canDismiss: vi.fn<() => boolean>(),
  dismissTo: vi.fn<(href: string) => void>(),
}));

vi.mock('expo-router', () => ({
  Redirect: ({ href }: { readonly href: string }) =>
    createElement('main', null, `redirect ${href}`),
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
  router.canDismiss.mockReset().mockReturnValue(false);
  router.dismissTo.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('unknown route', () => {
  it.each([true, false])(
    'redirects to Home on a cold start when __DEV__ is %s',
    (dev) => {
      expect(render(NotFoundRoute, dev)).toBe(
        `<main>redirect ${HOME_ROUTE}</main>`,
      );
      expect(router.dismissTo).not.toHaveBeenCalled();
    },
  );

  it('dismisses to the Home already in the stack when the app is open', () => {
    router.canDismiss.mockReturnValue(true);
    expect(render(NotFoundRoute, false)).toBe('');
    expect(router.dismissTo).toHaveBeenCalledExactlyOnceWith(HOME_ROUTE);
  });
});

describe('gate route', () => {
  it('renders the gate screen in a development build', () => {
    expect(render(GateRoute, true)).toBe('<main>gate</main>');
  });

  it.each([true, false])(
    'lands where an unknown route lands in a release build when a screen is below: %s',
    (below) => {
      router.canDismiss.mockReturnValue(below);
      expect(render(GateRoute, false)).toBe(render(NotFoundRoute, false));
    },
  );
});
