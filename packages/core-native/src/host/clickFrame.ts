import type { KitbagHostObject } from './KitbagHostObject.ts';

export interface WritableFrameValue {
  value: number;
}

export function writeIfChanged(target: WritableFrameValue, next: number): void {
  'worklet';
  if (target.value !== next) target.value = next;
}

export function readClickFrame(
  host: Pick<KitbagHostObject, 'bar_phase' | 'current_beat'>,
  barPhase: WritableFrameValue,
  currentBeat: WritableFrameValue,
): void {
  'worklet';
  barPhase.value = host.bar_phase;
  writeIfChanged(currentBeat, host.current_beat);
}
