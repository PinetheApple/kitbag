import {
  installedHostOrUndefined,
  KB_STOPPED_BEAT,
} from './KitbagHostObject.ts';

const STOPPED_BAR_PHASE = 0;
const STOPPED_BPM = 0;

export function readBarPhase(): number {
  'worklet';
  return installedHostOrUndefined()?.bar_phase ?? STOPPED_BAR_PHASE;
}

export function readCurrentBeat(): number {
  'worklet';
  return installedHostOrUndefined()?.current_beat ?? KB_STOPPED_BEAT;
}

export function readCurrentBpm(): number {
  'worklet';
  return installedHostOrUndefined()?.current_bpm ?? STOPPED_BPM;
}
