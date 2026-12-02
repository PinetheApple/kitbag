import { KB_TUNER_A4_HZ } from '@kitbag/core-native';
import type { ToolA4 } from '@kitbag/core-plugin-api';
import { a4InForce, a4Store, useA4 } from '@kitbag/core-state';

export const a4: ToolA4 = {
  useHz: () => useA4(a4InForce),
  getHz: () => a4InForce(a4Store.getState()),
  setHz: (hz) => {
    a4Store.getState().setA4(hz);
  },
  range: KB_TUNER_A4_HZ,
};
