import {
  setAbsentKinds,
  type AbsentKind,
  type AbsentTool,
  type PlayerKind,
} from '@kitbag/core-state';
import { useEffect } from 'react';

import { TOOL_ID } from './toolRoutes.ts';
import { useAbsentTools } from './useHomeTools.ts';
import { toolName } from '../settings/toolsText.ts';

const PLAYER_KIND_OF_TOOL: ReadonlyMap<string, PlayerKind> = new Map([
  [TOOL_ID.library, 'song'],
  [TOOL_ID.stems, 'stems'],
]);

export function absentPlayKinds(
  absent: readonly AbsentTool[],
): readonly AbsentKind[] {
  return absent.flatMap(({ tool }) => {
    const kind = PLAYER_KIND_OF_TOOL.get(tool.toolId);
    return kind === undefined ? [] : [{ kind, tool: toolName(tool) }];
  });
}

export function useAbsentPlayKinds(): void {
  const absent = useAbsentTools();
  useEffect(() => {
    setAbsentKinds(absentPlayKinds(absent));
  }, [absent]);
}
