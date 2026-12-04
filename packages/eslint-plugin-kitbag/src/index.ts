import type { Linter } from 'eslint';

import { kitbagPlugin, meta, rules } from './plugin.ts';

const recommended: Linter.Config[] = [
  {
    plugins: { kitbag: kitbagPlugin },
    rules: {
      'kitbag/native-only-in-core-native': 'error',
      'kitbag/zustand-create-only-in-core-state': 'error',
      'kitbag/plugin-api-imports-nothing': 'error',
      'kitbag/filename-naming-convention': 'error',
    },
  },
];

const crossBundle: Linter.Config[] = [
  {
    files: ['**/packages/core-state/src/**'],
    ignores: [
      '**/packages/core-state/src/index.ts',
      '**/*.test.{ts,tsx}',
      '**/*.test-helper.{ts,tsx}',
    ],
    plugins: { kitbag: kitbagPlugin },
    rules: { 'kitbag/no-cross-bundle-import': 'error' },
  },
];

const plugin = { meta, rules, configs: { recommended, crossBundle } };

export {
  boundariesElements,
  boundariesElementTypes,
  coreStateBundles,
} from './boundaries.ts';
export {
  downloadablePackages,
  downloadableZoneConfig,
  type ZoneBase,
} from './downloadableZone.ts';

export default plugin;
