import {
  setAbsentPlayers,
  type AbsentPlayer,
  type AbsentTool,
  type PlayerKind,
} from '@kitbag/core-state';
import { useEffect } from 'react';

import {
  isPlayerKind,
  playerKindOfTool,
  toolNameOfPlayer,
} from './playerTools.ts';
import { useAbsentTools } from './useHomeTools.ts';
import { toolName } from '../settings/toolsText.ts';

const KIND_SEPARATOR = ',';

let devAbsentKinds: readonly PlayerKind[] = [];

export function setDevAbsentKinds(kinds: string): void {
  devAbsentKinds = kinds.split(KIND_SEPARATOR).filter(isPlayerKind);
}

function withDevKinds(players: readonly AbsentPlayer[]) {
  if (!__DEV__) return players;
  const added = devAbsentKinds
    .filter((kind) => !players.some((player) => player.kind === kind))
    .map((kind) => ({ kind, tool: toolNameOfPlayer(kind) }));
  return [...players, ...added];
}

export function absentPlayers(
  absent: readonly AbsentTool[],
): readonly AbsentPlayer[] {
  return withDevKinds(
    absent.flatMap(({ tool }) => {
      const kind = playerKindOfTool(tool.toolId);
      return kind === undefined ? [] : [{ kind, tool: toolName(tool) }];
    }),
  );
}

export function useAbsentPlayers(): void {
  const absent = useAbsentTools();
  useEffect(() => {
    setAbsentPlayers(absentPlayers(absent));
  }, [absent]);
}
