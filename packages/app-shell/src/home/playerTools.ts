import type { PlayerKind } from '@kitbag/core-state';

import { TOOL_ID } from './toolRoutes.ts';

const TOOL_OF_PLAYER: Readonly<Record<PlayerKind, string>> = {
  song: TOOL_ID.library,
  stems: TOOL_ID.stems,
};

const PLAYER_KIND_OF_TOOL: ReadonlyMap<string, PlayerKind> = new Map(
  Object.entries(TOOL_OF_PLAYER).map(([kind, toolId]) => [
    toolId,
    kind as PlayerKind,
  ]),
);

export function toolIdOfPlayer(kind: PlayerKind): string {
  return TOOL_OF_PLAYER[kind];
}

export function playerKindOfTool(toolId: string): PlayerKind | undefined {
  return PLAYER_KIND_OF_TOOL.get(toolId);
}
