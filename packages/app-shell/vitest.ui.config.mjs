import { fileURLToPath } from 'node:url';

import { configDefaults, defineConfig } from 'vitest/config';

const local = (path) => fileURLToPath(new URL(path, import.meta.url));
const stateStub = (name) => local(`../core-state/src/testing/${name}.ts`);
const LIBRARY_TESTS = 'src/listening/Library*.test.tsx';

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'ui',
          include: ['src/**/*.test.tsx'],
          exclude: [...configDefaults.exclude, LIBRARY_TESTS],
          alias: {
            '@': local('src'),
            'react-native': stateStub('reactNativeHosts'),
            'react-native-reanimated': stateStub('reanimatedDriver'),
            'react-native-worklets': stateStub('reanimatedDriver'),
            'react-native-gesture-handler': stateStub('nativeLeaves'),
            'react-native-keyboard-controller': stateStub('nativeLeaves'),
            'react-native-svg': stateStub('nativeLeaves'),
            '@expo/vector-icons/MaterialCommunityIcons': stateStub('iconLeaf'),
            'expo-haptics': stateStub('expoHapticsStub'),
            '@op-engineering/op-sqlite': stateStub('opSqliteStub'),
          },
        },
      },
      {
        extends: true,
        test: {
          name: 'library',
          include: [LIBRARY_TESTS],
          alias: {
            '@kitbag/core-design': local('../core-design/src/pure.ts'),
            '@kitbag/core-state': local('../core-state/src/pure.ts'),
            'react-native': stateStub('reactNativeStub'),
            'expo-haptics': stateStub('expoHapticsStub'),
            '@op-engineering/op-sqlite': stateStub('opSqliteStub'),
          },
        },
      },
    ],
  },
});
