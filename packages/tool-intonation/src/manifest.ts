import type { CompiledToolManifest } from '@kitbag/core-plugin-api';

const ROUTES = {
  home: '/intonation',
} as const;

export const manifest = {
  id: 'intonation',
  name: 'Intonation trainer',
  icon: 'polyrhythm',
  routes: ROUTES,
  summary: 'Hold notes in tune',
} as const satisfies CompiledToolManifest;
