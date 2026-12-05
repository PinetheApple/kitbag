import {
  setAbsentPlayers,
  type AbsentPlayer,
  type AbsentTool,
} from '@kitbag/core-state';
import { useEffect } from 'react';

import { playerKindOfTool } from './playerTools.ts';
import { useAbsentTools } from './useHomeTools.ts';
import { toolName } from '../settings/toolsText.ts';

export function absentPlayers(
  absent: readonly AbsentTool[],
): readonly AbsentPlayer[] {
  return absent.flatMap(({ tool }) => {
    const kind = playerKindOfTool(tool.toolId);
    return kind === undefined ? [] : [{ kind, tool: toolName(tool) }];
  });
}

export function useAbsentPlayers(): void {
  const absent = useAbsentTools();
  useEffect(() => {
    setAbsentPlayers(absentPlayers(absent));
  }, [absent]);
}
