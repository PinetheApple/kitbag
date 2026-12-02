export const DRONE_TITLE = 'Drone';
export const PLAY_LABEL = 'Play drone';
export const STOP_LABEL = 'Stop drone';
export const CLOSE_LABEL = 'Close drone';
export const OFF_HINT = 'Plays with the metronome.';
export const ON_HINT = 'Keeps playing when you leave this screen.';
export const A4_HINT_DETAIL = 'also sets the Tuner';
export const ROW_LABEL = {
  root: 'Root',
  voicing: 'Voicing',
  timbre: 'Timbre',
  octave: 'Octave',
  fineTune: 'Fine tune',
  a4: 'A4 reference',
  volume: 'Volume',
} as const;

export function a4RowLabel(hz: number): string {
  return `${ROW_LABEL.a4}, ${String(hz)} hertz`;
}
