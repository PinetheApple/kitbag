import { LEGACY_TOOL_IDS } from '@kitbag/core-plugin-api';
import { describe, expect, it } from 'vitest';

import { BUNDLE_RULES } from './bundleRules.ts';

const ID = new RegExp(BUNDLE_RULES.patterns.id);
const KEY_ID = new RegExp(BUNDLE_RULES.patterns.keyId);
const ROUTE = new RegExp(BUNDLE_RULES.patterns.route);
const ROOT = `${BUNDLE_RULES.routePrefix}chords`;
const [LEGACY_ID] = LEGACY_TOOL_IDS;
const LEGACY_ROOT = `${BUNDLE_RULES.routePrefix}${LEGACY_ID}`;

describe('the manifest id pattern', () => {
  it.each(['chords', 'ear-trainer', LEGACY_ID])('accepts %s', (id) => {
    expect(ID.test(id)).toBe(true);
  });

  it.each(['earTrainer', 'PracticeHistory', `${LEGACY_ID}X`])(
    'rejects %j, a capitalised id not on the legacy list',
    (id) => {
      expect(ID.test(id)).toBe(false);
    },
  );

  it.each([`${LEGACY_ID}\n`, `x|${LEGACY_ID}`])(
    'rejects %j, which holds the legacy id only as part of the string',
    (id) => {
      expect(ID.test(id)).toBe(false);
    },
  );

  it('keeps key ids kebab-case', () => {
    expect(KEY_ID.test(LEGACY_ID)).toBe(false);
  });
});

describe('the manifest route pattern', () => {
  it.each([
    ROOT,
    `${ROOT}/scale`,
    `${ROOT}/scale/[id]`,
    `${ROOT}/a.b/[x_y-2]`,
    LEGACY_ROOT,
    `${LEGACY_ROOT}/[uuid]`,
  ])('accepts %s', (route) => {
    expect(ROUTE.test(route)).toBe(true);
  });

  it.each([
    `${ROOT}/[...rest]`,
    `${ROOT}/[[id]]`,
    `${ROOT}/[]`,
    `${ROOT}/scale[id]`,
    `${ROOT}/[id]x`,
    `${ROOT}/.hidden`,
    `${ROOT}/`,
    `${ROOT}//scale`,
    `${BUNDLE_RULES.routePrefix}earTrainer`,
    `${BUNDLE_RULES.routePrefix}PracticeHistory/[uuid]`,
  ])('rejects %s, which the tool route would not match as written', (route) => {
    expect(ROUTE.test(route)).toBe(false);
  });
});
