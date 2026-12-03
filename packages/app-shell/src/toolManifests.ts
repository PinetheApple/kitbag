import { manifest as drone } from '@kitbag/tool-drone/manifest';
import { manifest as library } from '@kitbag/tool-library/manifest';
import { manifest as stems } from '@kitbag/tool-stems/manifest';
import { manifest as sync } from '@kitbag/tool-sync/manifest';
import { manifest as tuner } from '@kitbag/tool-tuner/manifest';

export const TOOL_MANIFESTS = { drone, library, stems, sync, tuner } as const;
