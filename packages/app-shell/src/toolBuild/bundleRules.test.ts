import { describe, expect, it } from 'vitest';

import { BUNDLE_RULES } from './bundleRules.ts';

const ROUTE = new RegExp(BUNDLE_RULES.patterns.route);
const ROOT = `${BUNDLE_RULES.routePrefix}chords`;

describe('the manifest route pattern', () => {
  it.each([ROOT, `${ROOT}/scale`, `${ROOT}/scale/[id]`, `${ROOT}/a.b/[x_y-2]`])(
    'accepts %s',
    (route) => {
      expect(ROUTE.test(route)).toBe(true);
    },
  );

  it.each([
    `${ROOT}/[...rest]`,
    `${ROOT}/[[id]]`,
    `${ROOT}/[]`,
    `${ROOT}/scale[id]`,
    `${ROOT}/[id]x`,
    `${ROOT}/.hidden`,
    `${ROOT}/`,
    `${ROOT}//scale`,
  ])('rejects %s, which the tool route would not match as written', (route) => {
    expect(ROUTE.test(route)).toBe(false);
  });
});
