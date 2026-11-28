import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HOME_ROUTE } from '@/home/toolRoutes';

vi.mock('expo-router', () => ({
  Redirect: ({ href }: { readonly href: string }) =>
    createElement('main', null, `redirect ${href}`),
}));

vi.mock('@/gate/GateScreen', () => ({
  GateScreen: () => createElement('main', null, 'gate'),
}));

const { default: GateRoute } = await import('@/app/gate.tsx');
const { default: NotFoundRoute } = await import('@/app/+not-found.tsx');

function render(route: () => ReturnType<typeof GateRoute>, dev: boolean) {
  vi.stubGlobal('__DEV__', dev);
  return renderToStaticMarkup(createElement(route));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('unknown route', () => {
  it.each([true, false])('redirects to Home when __DEV__ is %s', (dev) => {
    expect(render(NotFoundRoute, dev)).toBe(
      `<main>redirect ${HOME_ROUTE}</main>`,
    );
  });
});

describe('gate route', () => {
  it('renders the gate screen in a development build', () => {
    expect(render(GateRoute, true)).toBe('<main>gate</main>');
  });

  it('lands where an unknown route lands in a release build', () => {
    expect(render(GateRoute, false)).toBe(render(NotFoundRoute, false));
  });
});
