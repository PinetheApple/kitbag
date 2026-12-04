import type { ToolStore } from '@kitbag/core-plugin-api';
import { DEGREES } from '@kitbag/core-theory';
import { createContext, useContext } from 'react';

import type { EarTrainerHost, UseTrainerDrone } from './drone.ts';
import type { EarHistory } from './logic/history.ts';
import { DEFAULT_INTRO } from './logic/intro.ts';
import { SHORT_SESSION_QUESTIONS, type EarSettings } from './logic/settings.ts';

const NO_TOOL =
  'Ear trainer screens render inside the screen register() returns';

export interface EarTrainerState {
  readonly settings: EarSettings;
  readonly history: EarHistory;
}

export const INITIAL_STATE: EarTrainerState = {
  settings: {
    key: { tonic: 'A', mode: 'major' },
    reference: 'drone',
    kind: 'notes',
    degrees: DEGREES,
    labels: 'numbers',
    length: SHORT_SESSION_QUESTIONS,
    intro: DEFAULT_INTRO,
  },
  history: [],
};

export interface EarTrainerTool {
  readonly host: EarTrainerHost;
  readonly store: ToolStore<EarTrainerState>;
  readonly useDrone: UseTrainerDrone;
}

export const EarTrainerContext = createContext<EarTrainerTool | null>(null);

export function useEarTrainer(): EarTrainerTool {
  const tool = useContext(EarTrainerContext);
  if (tool === null) throw new Error(NO_TOOL);
  return tool;
}
