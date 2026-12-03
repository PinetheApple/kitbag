import type { CompiledToolManifest } from '@kitbag/core-plugin-api';

const ROUTES = {
  home: '/drone',
} as const;

export const manifest = {
  id: 'drone',
  name: 'Drone',
  icon: 'sound',
  routes: ROUTES,
  summary: 'Reference tones under your playing',
} as const satisfies CompiledToolManifest;
