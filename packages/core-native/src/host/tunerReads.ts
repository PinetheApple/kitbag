import { KB_TUNER_NO_NOTE } from '../generated/nativeConstants.gen.ts';
import { installedHostOrUndefined } from './KitbagHostObject.ts';

const NO_ERROR_CENTS = 0;
const NO_MEASURED_MIDI = 0;
const NOT_HEARD = 0;

export function readTunerCents(): number {
  'worklet';
  return installedHostOrUndefined()?.tuner_error_cents ?? NO_ERROR_CENTS;
}

export function readTunerMeasuredNote(): number {
  'worklet';
  return installedHostOrUndefined()?.tuner_measured_midi ?? NO_MEASURED_MIDI;
}

export function readTunerTargetNote(): number {
  'worklet';
  return installedHostOrUndefined()?.tuner_target_midi ?? KB_TUNER_NO_NOTE;
}

export function readTunerCanHear(): boolean {
  'worklet';
  return (
    (installedHostOrUndefined()?.tuner_can_hear_note ?? NOT_HEARD) !== NOT_HEARD
  );
}
