import type { CompiledToolManifest } from '@kitbag/core-plugin-api';

const ROUTES = {
  home: '/t/ear-trainer',
} as const;

export const manifest = {
  id: 'ear-trainer',
  name: 'Ear trainer',
  icon: 'earTrainer',
  routes: ROUTES,
  summary: 'Name notes and chords by degree',
} as const satisfies CompiledToolManifest;
