import type { CompiledToolManifest } from '@kitbag/core-plugin-api';

const ROUTES = {
  home: '/ear-trainer',
} as const;

export const manifest = {
  id: 'ear-trainer',
  name: 'Ear trainer',
  icon: 'earTrainer',
  routes: ROUTES,
} as const satisfies CompiledToolManifest;
