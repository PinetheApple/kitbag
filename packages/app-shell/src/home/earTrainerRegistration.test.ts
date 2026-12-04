import { manifest } from '@kitbag/tool-ear-trainer/manifest';
import { describe, expect, it } from 'vitest';

import { TOOL_ROUTE_PREFIX } from '../toolHost/bundleContract.ts';
import { HOME_TOOLS, TOOL_ID } from './registry.ts';

const ids = (tools: readonly { readonly id: string }[]) =>
  tools.map((tool) => tool.id);
const entry = HOME_TOOLS.find((tool) => tool.id === manifest.id);

describe('the Ear trainer in the shell', () => {
  it('describes itself as the design does', () => {
    expect(entry?.summary).toBe('Name notes and chords by degree');
  });

  it('opens on its downloadable route, so one route serves both copies', () => {
    expect(entry?.homeTile?.route).toBe(`${TOOL_ROUTE_PREFIX}${manifest.id}`);
  });

  it('follows the Intonation trainer tile', () => {
    const order = ids(HOME_TOOLS);
    expect(order.indexOf(manifest.id)).toBe(
      order.indexOf(TOOL_ID.intonation) + 1,
    );
  });
});
