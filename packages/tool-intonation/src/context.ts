import type { ToolStore } from '@kitbag/core-plugin-api';
import { createContext, useContext } from 'react';

import type { IntonationHost, UseTrainerDrone } from './drone.ts';
import {
  DEFAULT_HOLD_SECONDS,
  DEFAULT_START_BAND,
  type AnswerLimit,
  type BandCents,
  type HoldSeconds,
  type IntonationHistory,
  type IntonationMode,
  type SessionMinutes,
} from './logic.ts';
import { FIFTH_INTERVAL } from './screen/earText.ts';

const NO_TOOL =
  'Intonation screens render inside the screen register() returns';

export interface EarSettings {
  readonly intervalIndex: number;
  readonly startBand: BandCents;
  readonly limit: AnswerLimit;
}

export interface HoldSettings {
  readonly holdSeconds: HoldSeconds;
  readonly limit: SessionMinutes;
}

export interface IntonationState {
  readonly mode: IntonationMode;
  readonly ear: EarSettings;
  readonly hold: HoldSettings;
  readonly history: IntonationHistory;
}

export const INITIAL_STATE: IntonationState = {
  mode: 'tuneByEar',
  ear: {
    intervalIndex: FIFTH_INTERVAL,
    startBand: DEFAULT_START_BAND,
    limit: 'open',
  },
  hold: { holdSeconds: DEFAULT_HOLD_SECONDS, limit: 'open' },
  history: [],
};

export interface IntonationTool {
  readonly host: IntonationHost;
  readonly store: ToolStore<IntonationState>;
  readonly useDrone: UseTrainerDrone;
}

export const IntonationContext = createContext<IntonationTool | null>(null);

export function useIntonation(): IntonationTool {
  const tool = useContext(IntonationContext);
  if (tool === null) throw new Error(NO_TOOL);
  return tool;
}
