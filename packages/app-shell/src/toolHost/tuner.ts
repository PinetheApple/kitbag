import {
  KB_TUNER_NO_NOTE,
  readTunerCanHear,
  readTunerCents,
  readTunerMeasuredNote,
  readTunerTargetNote,
} from '@kitbag/core-native';
import type { ToolTuner } from '@kitbag/core-plugin-api';

export const tuner: ToolTuner = {
  reads: {
    cents: readTunerCents,
    measuredNote: readTunerMeasuredNote,
    targetNote: readTunerTargetNote,
    canHear: readTunerCanHear,
  },
  noNote: KB_TUNER_NO_NOTE,
};
