import { KB_TUNER_NO_NOTE } from '../generated/nativeConstants.gen.ts';
import { installedHostOrUndefined } from './KitbagHostObject.ts';

const NO_ERROR_CENTS = 0;
const ENGINE_NO_MEASURED_MIDI = 0;
const NOT_HEARD = 0;
const NO_SOUND_ISSUE_CLEAR = 0;

export function readTunerCents(): number {
  'worklet';
  return installedHostOrUndefined()?.tuner_error_cents ?? NO_ERROR_CENTS;
}

export function readTunerMeasuredNote(): number {
  'worklet';
  const midi =
    installedHostOrUndefined()?.tuner_measured_midi ?? ENGINE_NO_MEASURED_MIDI;
  return midi === ENGINE_NO_MEASURED_MIDI ? KB_TUNER_NO_NOTE : midi;
}

export function readTunerTargetNote(): number {
  'worklet';
  return installedHostOrUndefined()?.tuner_target_midi ?? KB_TUNER_NO_NOTE;
}

export function readTunerNoSound(): boolean {
  'worklet';
  return (
    (installedHostOrUndefined()?.tuner_no_sound_issue ??
      NO_SOUND_ISSUE_CLEAR) !== NO_SOUND_ISSUE_CLEAR
  );
}

export function readTunerCanHear(): boolean {
  'worklet';
  return (
    (installedHostOrUndefined()?.tuner_can_hear_note ?? NOT_HEARD) !== NOT_HEARD
  );
}
