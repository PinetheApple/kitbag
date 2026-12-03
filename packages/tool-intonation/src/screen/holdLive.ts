import type { TuneGlyph } from '@kitbag/core-design';
import { useMemo } from 'react';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';

import { isInBand, type HoldSession } from '../logic.ts';
import {
  HOLD_LABEL,
  HOLD_RESET_LABEL,
  holdProgressText,
  liveCaption,
  NO_NOTE_TEXT,
  playCaption,
  zoneLabel,
  zoneOf,
  type PitchZone,
} from './singText.ts';

const ON = 1;
const OFF = 0;

export interface HoldLive {
  readonly needle: SharedValue<number>;
  readonly heard: SharedValue<number>;
  readonly inBand: SharedValue<number>;
  readonly value: SharedValue<string>;
  readonly caption: SharedValue<string>;
  readonly label: SharedValue<string>;
  readonly direction: SharedValue<TuneGlyph>;
  readonly holdLabel: SharedValue<string>;
  readonly holdText: SharedValue<string>;
  readonly holdShare: SharedValue<number>;
}

const GLYPH: Readonly<Record<PitchZone, TuneGlyph>> = {
  silent: 'none',
  inBand: 'inTune',
  sharp: 'down',
  flat: 'up',
};

export function useHoldLive(): HoldLive {
  const needle = useSharedValue(0);
  const heard = useSharedValue(OFF);
  const inBand = useSharedValue(OFF);
  const value = useSharedValue(NO_NOTE_TEXT);
  const caption = useSharedValue('');
  const label = useSharedValue('');
  const direction = useSharedValue<TuneGlyph>('none');
  const holdLabel = useSharedValue(HOLD_LABEL);
  const holdText = useSharedValue('');
  const holdShare = useSharedValue(0);
  return useMemo(
    () => ({
      needle,
      heard,
      inBand,
      value,
      caption,
      label,
      direction,
      holdLabel,
      holdText,
      holdShare,
    }),
    [
      needle,
      heard,
      inBand,
      value,
      caption,
      label,
      direction,
      holdLabel,
      holdText,
      holdShare,
    ],
  );
}

export function paint(
  live: HoldLive,
  session: HoldSession,
  cents: number | null,
  note: string,
) {
  'worklet';
  const inBand = cents !== null && isInBand(cents, session.band);
  const now = zoneOf(cents, inBand);
  live.heard.value = cents === null ? OFF : ON;
  live.needle.value = cents ?? 0;
  live.inBand.value = inBand ? ON : OFF;
  live.value.value = cents === null ? NO_NOTE_TEXT : note;
  live.caption.value =
    cents === null ? playCaption(note) : liveCaption(cents, now);
  live.label.value = zoneLabel(note, now);
  live.direction.value = GLYPH[now];
  live.holdLabel.value =
    now === 'sharp' || now === 'flat' ? HOLD_RESET_LABEL : HOLD_LABEL;
  live.holdText.value = holdProgressText(
    session.holdProgressSeconds,
    session.holdSeconds,
  );
  live.holdShare.value = session.holdProgressSeconds / session.holdSeconds;
}
