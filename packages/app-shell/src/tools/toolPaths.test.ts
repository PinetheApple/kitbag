import type { ToolPlugin } from '@kitbag/core-plugin-api';
import { describe, expect, it } from 'vitest';

import {
  catalogueTool,
  installedManifest as manifestOf,
} from '@/settings/catalogueTool.test-helper';
import { BUILT_TOOL_IDS, TOOL_ID } from '@/home/registry';
import { TOOL_ROUTE_PREFIX } from '@/toolHost/bundleContract';

import {
  findDownloadedTool,
  installedManifestOf,
  routeFor,
  routesDeclared,
  screenFor,
} from './toolPaths.ts';

const ID = 'chords';
const ROOT = `${TOOL_ROUTE_PREFIX}${ID}`;
const SCALE = `${ROOT}/scale/[id]`;
const NEW_SCALE = `${ROOT}/scale/new`;
const PARAM_THEN_STATIC = `${ROOT}/a/[x]/b`;
const STATIC_THEN_PARAM = `${ROOT}/a/b/[y]`;

function Home() {
  return null;
}
function Scale() {
  return null;
}
function NewScale() {
  return null;
}

function plugin(routes: unknown, id = ID): ToolPlugin {
  return { id, name: 'Chords', icon: 'metronome', routes } as ToolPlugin;
}

const CHORDS = plugin([
  { path: ROOT, screen: Home },
  { path: SCALE, screen: Scale },
  { path: NEW_SCALE, screen: NewScale },
]);
const DECLARED = [ROOT, SCALE, NEW_SCALE];

describe('screenFor', () => {
  it.each([
    ['the tool root', [], Home],
    ['a [param] segment', ['scale', 'c-major'], Scale],
    ['a static segment over a [param] one', ['scale', 'new'], NewScale],
  ] as const)('mounts %s', (_, segments, screen) => {
    expect(screenFor(CHORDS, segments)).toBe(screen);
  });

  it.each([
    ['an unknown path', ['chord', 'c']],
    ['a path one segment short', ['scale']],
    ['a path one segment long', ['scale', 'c', 'extra']],
    ['an empty [param] segment', ['scale', '']],
  ] as const)('mounts nothing for %s', (_, segments) => {
    expect(screenFor(CHORDS, segments)).toBeUndefined();
  });

  const paramFirst = { path: PARAM_THEN_STATIC, screen: Home };
  const staticFirst = { path: STATIC_THEN_PARAM, screen: Scale };

  it.each([
    ['listed first', [staticFirst, paramFirst]],
    ['listed second', [paramFirst, staticFirst]],
  ])(
    'prefers the earlier static segment whichever route is %s',
    (_, routes) => {
      expect(screenFor(plugin(routes), ['a', 'b', 'b'])).toBe(Scale);
    },
  );
});

describe('routeFor', () => {
  it('names each [param] segment by the value in the path', () => {
    expect(routeFor(CHORDS, ['scale', 'c-major'])?.params).toEqual({
      id: 'c-major',
    });
  });

  it('gives a static route no params', () => {
    expect(routeFor(CHORDS, ['scale', 'new'])?.params).toEqual({});
  });
});

describe('routesDeclared', () => {
  it('accepts a plugin whose routes its manifest declares', () => {
    expect(routesDeclared(CHORDS, DECLARED)).toBe(true);
  });

  it('rejects a plugin that declares a route its manifest does not', () => {
    expect(routesDeclared(CHORDS, [ROOT, SCALE])).toBe(false);
  });

  it('rejects a plugin route that leaves /t/<id>, even if the manifest lists it', () => {
    const stray = `${TOOL_ROUTE_PREFIX}other`;
    const reaching = plugin([
      { path: ROOT, screen: Home },
      { path: stray, screen: Scale },
    ]);
    expect(routesDeclared(reaching, [ROOT, stray])).toBe(false);
  });

  it.each([
    ['routes that are not an array', { path: ROOT, screen: Home }],
    ['no routes', undefined],
    ['a route that is not an object', [ROOT]],
    ['a null route', [null]],
    ['a path that is not a string', [{ path: 1, screen: Home }]],
    ['a screen that is not a function', [{ path: ROOT, screen: 'Home' }]],
    ['a route with no screen', [{ path: ROOT }]],
  ])('rejects %s without throwing', (_, routes) => {
    expect(routesDeclared(plugin(routes), DECLARED)).toBe(false);
  });
});

describe('installedManifestOf a downloaded tool', () => {
  const manifest = manifestOf({ routes: [ROOT] });
  const catalogue = (tool: ReturnType<typeof catalogueTool>) => ({
    hostVersionName: null,
    indexProblem: null,
    highWaterProblem: null,
    tools: [tool],
  });

  it('finds an installed downloaded tool', () => {
    const tool = catalogueTool(ID, {
      installedVersion: '1.0.0',
      installedManifest: manifest,
    });
    expect(
      installedManifestOf(
        findDownloadedTool(catalogue(tool), BUILT_TOOL_IDS, ID),
      ),
    ).toBe(manifest);
  });

  it.each([
    ['not installed', catalogueTool(ID)],
    [
      'broken',
      catalogueTool(ID, {
        installedVersion: '1.0.0',
        installedProblem: 'E_TOOL_SIGNATURE',
        installedManifest: manifest,
      }),
    ],
  ])('skips a tool that is %s', (_, tool) => {
    expect(
      installedManifestOf(
        findDownloadedTool(catalogue(tool), BUILT_TOOL_IDS, ID),
      ),
    ).toBe(undefined);
  });

  it('never resolves a compiled-in tool', () => {
    const tuner = catalogueTool(TOOL_ID.tuner, {
      installedVersion: '1.0.0',
      installedManifest: manifest,
    });
    expect(
      installedManifestOf(
        findDownloadedTool(catalogue(tuner), BUILT_TOOL_IDS, TOOL_ID.tuner),
      ),
    ).toBeUndefined();
  });
});
