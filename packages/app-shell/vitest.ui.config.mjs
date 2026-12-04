import { fileURLToPath } from 'node:url';

import { configDefaults, defineConfig } from 'vitest/config';

const local = (path) => fileURLToPath(new URL(path, import.meta.url));
const stateStub = (name) => local(`../core-state/src/testing/${name}.ts`);
const LIBRARY_TESTS = [
  'src/listening/Library*.test.tsx',
  'src/listening/{MiniPlayer,miniPlayerDetail,notices,rowLayout,rowText}.test.ts',
];

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    alias: {
      'expo-haptics': stateStub('expoHapticsStub'),
      '@op-engineering/op-sqlite': stateStub('opSqliteStub'),
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'ui',
          include: ['src/**/*.test.tsx', 'src/listening/upNextText.test.ts'],
          exclude: [...configDefaults.exclude, ...LIBRARY_TESTS],
          alias: {
            '@': local('src'),
            'react-native': stateStub('reactNativeHosts'),
            'react-native-reanimated': stateStub('reanimatedDriver'),
            'react-native-worklets': stateStub('reanimatedDriver'),
            'react-native-gesture-handler': stateStub('nativeLeaves'),
            'react-native-keyboard-controller': stateStub('nativeLeaves'),
            'react-native-svg': stateStub('nativeLeaves'),
            '@expo/vector-icons/MaterialCommunityIcons': stateStub('iconLeaf'),
            'react-native-safe-area-context': stateStub('safeAreaContext'),
            'expo-router': stateStub('expoRouter'),
          },
        },
      },
      {
        extends: true,
        test: {
          name: 'library',
          include: LIBRARY_TESTS,
          alias: {
            '@kitbag/core-design': local('../core-design/src/pure.ts'),
            '@kitbag/core-state': local('../core-state/src/pure.ts'),
            'react-native': stateStub('reactNativeStub'),
            'react-native-reanimated': stateStub('reanimatedDriver'),
            'react-native-worklets': stateStub('reanimatedDriver'),
          },
        },
      },
    ],
  },
});
