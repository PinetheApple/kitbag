import { manifest as drone } from '@kitbag/tool-drone/manifest';
import { manifest as earTrainer } from '@kitbag/tool-ear-trainer/manifest';
import { manifest as intonation } from '@kitbag/tool-intonation/manifest';
import { manifest as library } from '@kitbag/tool-library/manifest';
import { manifest as stems } from '@kitbag/tool-stems/manifest';
import { manifest as sync } from '@kitbag/tool-sync/manifest';
import { manifest as tuner } from '@kitbag/tool-tuner/manifest';

export const TOOL_MANIFESTS = {
  drone,
  earTrainer,
  intonation,
  library,
  stems,
  sync,
  tuner,
} as const;
