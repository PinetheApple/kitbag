import type { AbsentTool } from '@kitbag/core-state';
import { describe, expect, it } from 'vitest';

import { TOOL_ID } from './toolRoutes.ts';
import { absentPlayers } from './absentPlayers.ts';
import { toolIdOfPlayer } from './playerTools.ts';

const absentTool = (toolId: string, name: string) =>
  ({
    tool: { toolId, name, installedManifest: null },
    data: { items: 1 },
  }) as unknown as AbsentTool;

describe('the song kinds an absent tool stops from playing', () => {
  it('maps Songs to single songs and Stem songs to stem songs, by tool name', () => {
    expect(
      absentPlayers([
        absentTool(TOOL_ID.library, 'Songs'),
        absentTool(TOOL_ID.stems, 'Stem songs'),
      ]),
    ).toEqual([
      { kind: 'song', tool: 'Songs', kept: 1 },
      { kind: 'stems', tool: 'Stem songs', kept: 1 },
    ]);
  });

  it('ignores absent tools that play no songs', () => {
    expect(absentPlayers([absentTool(TOOL_ID.tuner, 'Tuner')])).toEqual([]);
  });
});

describe('the tool page a song kind opens', () => {
  it('is the tool that plays that kind', () => {
    expect(toolIdOfPlayer('song')).toBe(TOOL_ID.library);
    expect(toolIdOfPlayer('stems')).toBe(TOOL_ID.stems);
  });
});
