import type { ToolHost } from '@kitbag/core-plugin-api';
import { createContext, useContext } from 'react';

import { SESSION_PARAM, SESSION_PATH } from './manifest.ts';

const NO_TOOL =
  'Practice history screens render inside the screens register() returns';
const METRONOME_TOOL_ID = 'metronome';

export type PracticeHistoryHost = Pick<
  ToolHost,
  'practice' | 'screen' | 'navigation'
>;

export interface PracticeHistoryTool {
  readonly host: PracticeHistoryHost;
  readonly openSession: (uuid: string) => void;
  readonly openMetronome: () => void;
}

export function toolOf(host: PracticeHistoryHost): PracticeHistoryTool {
  const { navigation } = host;
  return {
    host,
    openSession: (uuid) => {
      navigation.open(SESSION_PATH, { [SESSION_PARAM]: uuid });
    },
    openMetronome: () => {
      navigation.openTool(METRONOME_TOOL_ID);
    },
  };
}

export const PracticeHistoryContext = createContext<PracticeHistoryTool | null>(
  null,
);

export function usePracticeHistoryTool(): PracticeHistoryTool {
  const tool = useContext(PracticeHistoryContext);
  if (tool === null) throw new Error(NO_TOOL);
  return tool;
}
