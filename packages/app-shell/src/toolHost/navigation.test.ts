import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TOOL_ROUTES } from '../home/toolRoutes.ts';
import { ToolParamsContext } from '../tools/toolParams.ts';
import { TOOL_ROUTE_PREFIX } from './bundleContract.ts';
import { navigationFor, toolRoot } from './navigation.ts';

const expoRouter = vi.hoisted(() => {
  const search: Record<string, string | string[]> = {};
  return { router: { push: vi.fn() }, search, useFocusEffect: vi.fn() };
});

vi.mock('expo-router', () => ({
  router: expoRouter.router,
  useFocusEffect: expoRouter.useFocusEffect,
  useLocalSearchParams: () => expoRouter.search,
}));

const COMPILED = 'practiceHistory';
const COMPILED_ROOT = TOOL_ROUTES.practiceHistory.home;
const DOWNLOADED = 'chords';
const DOWNLOADED_ROOT = `${TOOL_ROUTE_PREFIX}${DOWNLOADED}`;
const UUID = 'b7d1';

function paramsSeen(
  matched: Readonly<Record<string, string>> | null,
): Readonly<Partial<Record<string, string>>> {
  const seen: Readonly<Partial<Record<string, string>>>[] = [];
  const { useParams } = navigationFor(DOWNLOADED);
  function Probe() {
    seen.push(useParams());
    return null;
  }
  renderToStaticMarkup(
    createElement(
      ToolParamsContext.Provider,
      { value: matched },
      createElement(Probe),
    ),
  );
  const [params] = seen;
  if (params === undefined) throw new Error('probe did not render');
  return params;
}

beforeEach(() => {
  vi.clearAllMocks();
  expoRouter.search = {};
});

describe('toolRoot', () => {
  it.each([
    ['a compiled-in tool at its own route', COMPILED, COMPILED_ROOT],
    ['a downloaded tool under the tool prefix', DOWNLOADED, DOWNLOADED_ROOT],
    [
      'a compiled-in tool with no legacy route',
      'ear-trainer',
      '/t/ear-trainer',
    ],
  ])('roots %s', (_, id, root) => {
    expect(toolRoot(id)).toBe(root);
  });
});

describe('navigation open', () => {
  it.each([
    [COMPILED, COMPILED_ROOT],
    [DOWNLOADED, DOWNLOADED_ROOT],
  ])('opens %s at its root for an empty path', (id, root) => {
    navigationFor(id).open('');
    expect(expoRouter.router.push).toHaveBeenCalledExactlyOnceWith(root);
  });

  it.each([
    [COMPILED, COMPILED_ROOT],
    [DOWNLOADED, DOWNLOADED_ROOT],
  ])('fills a [param] path under the root of %s', (id, root) => {
    navigationFor(id).open('[uuid]', { uuid: UUID });
    expect(expoRouter.router.push).toHaveBeenCalledExactlyOnceWith({
      pathname: `${root}/[uuid]`,
      params: { uuid: UUID },
    });
  });

  it.each([
    ['an absolute path', '/settings'],
    ['a parent segment', '../metronome'],
    ['a parent segment deeper in', 'scale/../../metronome'],
    ['an empty segment', 'scale//c'],
    ['a query', 'scale?x=1'],
    ['a dot segment', './scale'],
  ])('refuses %s that escapes the root', (_, path) => {
    expect(() => {
      navigationFor(DOWNLOADED).open(path);
    }).toThrow(path);
    expect(expoRouter.router.push).not.toHaveBeenCalled();
  });
});

describe('navigation openTool', () => {
  it.each([
    ['metronome', TOOL_ROUTES.metronome.home],
    [DOWNLOADED, DOWNLOADED_ROOT],
  ])('opens %s at its root', (id, root) => {
    navigationFor(COMPILED).openTool(id);
    expect(expoRouter.router.push).toHaveBeenCalledExactlyOnceWith(root);
  });

  it('refuses an id that is not a tool id', () => {
    expect(() => {
      navigationFor(COMPILED).openTool('../settings');
    }).toThrow('../settings');
    expect(expoRouter.router.push).not.toHaveBeenCalled();
  });
});

describe('navigation useParams', () => {
  it('reads the route params of a compiled-in route', () => {
    expoRouter.search = { uuid: UUID, many: ['a', 'b'] };
    expect(paramsSeen(null)).toEqual({ uuid: UUID });
  });

  it("reads a /t/ route's matched segments and query, not the host's own keys", () => {
    expoRouter.search = { tool: DOWNLOADED, path: [UUID], from: 'list' };
    expect(paramsSeen({ uuid: UUID })).toEqual({ uuid: UUID, from: 'list' });
  });
});
