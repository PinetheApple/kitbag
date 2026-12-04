import { KB_TOOL_REJECTION, type ToolCatalogue } from '@kitbag/core-native';
import { describe, expect, it } from 'vitest';

import {
  catalogueTool,
  installedManifest,
} from '../settings/catalogueTool.test-helper.ts';
import { HOME_TOOL_IDS, HOME_TOOLS, toolStatus } from './registry.ts';
import { homeTools } from './useHomeTools.ts';

const CATALOGUE: ToolCatalogue = {
  hostVersionName: null,
  indexProblem: null,
  highWaterProblem: null,
  tools: [
    catalogueTool('recorder', {
      installedVersion: '0.9.0',
      installedManifest: installedManifest(),
    }),
    catalogueTool('not-a-tool', {
      installedVersion: '1.0.2',
      installedProblem: KB_TOOL_REJECTION.signature,
    }),
    catalogueTool('chords'),
  ],
};

describe('homeTools', () => {
  it('offers only the built tools until the tool list is read', () => {
    expect(homeTools(null, true)).toEqual({
      tools: HOME_TOOLS,
      ready: false,
      onPhone: HOME_TOOL_IDS,
    });
  });

  it('waits for the breaker start state as well as the tool list', () => {
    expect(homeTools(CATALOGUE, false).ready).toBe(false);
  });

  it('adds the downloaded tools after the built ones once it is read', () => {
    const { tools, ready } = homeTools(CATALOGUE, true);
    expect(ready).toBe(true);
    expect(tools.map((tool) => tool.id)).toEqual([
      ...HOME_TOOL_IDS,
      'recorder',
    ]);
  });

  it('counts a broken install as on the phone, and a tool to download not', () => {
    expect(homeTools(CATALOGUE, true).onPhone).toEqual([
      ...HOME_TOOL_IDS,
      'recorder',
      'not-a-tool',
    ]);
  });
});

describe('homeTools with a tool the user had', () => {
  const KEPT = { bytes: 40, items: 3 };
  const absent = [{ tool: catalogueTool('chords'), data: KEPT }];

  it('lists it after the downloaded tools, absent, and keeps it on the phone', () => {
    const { tools, onPhone } = homeTools(CATALOGUE, true, absent);
    const kept = tools.at(-1);
    expect(kept).toMatchObject({ id: 'chords', kept: KEPT });
    expect(kept === undefined ? null : toolStatus(kept)).toBe('absent');
    expect(onPhone.at(-1)).toBe('chords');
  });
});
