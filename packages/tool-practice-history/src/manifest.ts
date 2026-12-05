import type {
  CompiledToolManifest,
  LEGACY_TOOL_IDS,
} from '@kitbag/core-plugin-api';

export const SESSION_PARAM = 'uuid';
export const SESSION_PATH = `[${SESSION_PARAM}]`;

const ROUTES = {
  home: '/practice',
  session: `/practice/${SESSION_PATH}`,
} as const;

export const manifest = {
  id: 'practiceHistory' satisfies (typeof LEGACY_TOOL_IDS)[number],
  name: 'Practice history',
  icon: 'practice',
  routes: ROUTES,
} as const satisfies CompiledToolManifest;
