import type { AbsentTool } from '@kitbag/core-state';
import { describe, expect, it } from 'vitest';

import { TOOL_ID } from './toolRoutes.ts';
import { absentPlayKinds } from './absentPlayKinds.ts';

const absentTool = (toolId: string, name: string) =>
  ({
    tool: { toolId, name, installedManifest: null },
    data: { items: 1 },
  }) as unknown as AbsentTool;

describe('the song kinds an absent tool stops from playing', () => {
  it('maps Songs to single songs and Stem songs to stem songs, by tool name', () => {
    expect(
      absentPlayKinds([
        absentTool(TOOL_ID.library, 'Songs'),
        absentTool(TOOL_ID.stems, 'Stem songs'),
      ]),
    ).toEqual([
      { kind: 'song', tool: 'Songs' },
      { kind: 'stems', tool: 'Stem songs' },
    ]);
  });

  it('ignores absent tools that play no songs', () => {
    expect(absentPlayKinds([absentTool(TOOL_ID.tuner, 'Tuner')])).toEqual([]);
  });
});
