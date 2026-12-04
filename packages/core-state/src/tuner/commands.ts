import type { KitbagCommandsSpec } from '@kitbag/core-native';

export type TunerCommands = Pick<
  KitbagCommandsSpec,
  | 'tunerStart'
  | 'tunerStop'
  | 'tunerSetTuning'
  | 'tunerSetTargetString'
  | 'tunerSetChromatic'
  | 'tunerSetA4'
  | 'tunerResetNotePresence'
>;
