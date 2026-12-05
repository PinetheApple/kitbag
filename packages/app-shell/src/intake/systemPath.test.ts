import { describe, expect, it } from 'vitest';

import { TOOL_ROUTES } from '@/home/toolRoutes';
import { TOOL_ROUTE_PREFIX } from '@/toolHost/bundleContract';
import { TOOL_MANIFESTS } from '@/toolManifests';

import { redirectSystemPath, RETIRED_TOOL_ROUTES } from './systemPath.ts';

const CONTENT = 'content://com.android.providers.downloads/document/42';
const FILE = 'file:///sdcard/Download/Everlong.mp3';

describe('routing a system file URI', () => {
  it.each([CONTENT, FILE])('opens Home when %s starts the app', (path) => {
    expect(redirectSystemPath({ path, initial: true })).toBe('/');
  });

  it.each([CONTENT, FILE])(
    'stays on the current screen when %s arrives warm',
    (path) => {
      expect(redirectSystemPath({ path, initial: false })).toBe('');
    },
  );

  it.each([
    'kitbag://stemdeck?server=https%3A%2F%2Fexample.test',
    'exp+kitbag://stemdeck',
    '/stems',
  ])('passes %s through unchanged', (path) => {
    expect(redirectSystemPath({ path, initial: true })).toBe(path);
    expect(redirectSystemPath({ path, initial: false })).toBe(path);
  });
});

describe('routing a route of a tool that left the app', () => {
  it.each([
    ['/ear-trainer', '/t/ear-trainer'],
    ['kitbag://ear-trainer', '/t/ear-trainer'],
    ['exp+kitbag://ear-trainer', '/t/ear-trainer'],
    ['/ear-trainer/session?degree=5', '/t/ear-trainer/session?degree=5'],
    ['kitbag://ear-trainer?degree=5', '/t/ear-trainer?degree=5'],
  ])('sends %s to %s', (path, routed) => {
    expect(redirectSystemPath({ path, initial: true })).toBe(routed);
    expect(redirectSystemPath({ path, initial: false })).toBe(routed);
  });

  it.each(['/ear-trainers', '/t/ear-trainer', '/metronome'])(
    'leaves %s alone',
    (path) => {
      expect(redirectSystemPath({ path, initial: true })).toBe(path);
    },
  );

  it('names only tools that exist, by routes no screen serves any more', () => {
    const toolIds = Object.values(TOOL_MANIFESTS).map(
      (manifest) => manifest.id,
    );
    const liveRoots = Object.values(TOOL_ROUTES).flatMap((group) =>
      Object.values(group).map((route) => route.split('/')[1]),
    );
    for (const [segment, toolId] of Object.entries(RETIRED_TOOL_ROUTES)) {
      expect(toolIds).toContain(toolId);
      expect(liveRoots).not.toContain(segment);
      expect(`/${segment}`.startsWith(TOOL_ROUTE_PREFIX)).toBe(false);
    }
  });
});
