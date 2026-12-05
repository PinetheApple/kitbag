import type { PlayerKind } from '@kitbag/core-state';

import { TOOL_MANIFESTS } from '../toolManifests.ts';

const TOOL_OF_PLAYER = {
  song: TOOL_MANIFESTS.library,
  stems: TOOL_MANIFESTS.stems,
} as const satisfies Readonly<Record<PlayerKind, unknown>>;

const PLAYER_KIND_OF_TOOL: ReadonlyMap<string, PlayerKind> = new Map(
  Object.entries(TOOL_OF_PLAYER).map(([kind, manifest]) => [
    manifest.id,
    kind as PlayerKind,
  ]),
);

export function isPlayerKind(word: string): word is PlayerKind {
  return Object.hasOwn(TOOL_OF_PLAYER, word);
}

export function toolIdOfPlayer(kind: PlayerKind): string {
  return TOOL_OF_PLAYER[kind].id;
}

export function toolNameOfPlayer(kind: PlayerKind): string {
  return TOOL_OF_PLAYER[kind].name;
}

export function playerKindOfTool(toolId: string): PlayerKind | undefined {
  return PLAYER_KIND_OF_TOOL.get(toolId);
}
