import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const stub = (path) => fileURLToPath(new URL(path, import.meta.url));

// Barrels that reach react-native (Flow) or native modules resolve to their pure parts.
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    include: [
      'src/logic/**/*.test.ts',
      'src/screen/useEndPracticeOnLeave.test.ts',
      'src/screen/muteStrips.test.ts',
      'src/screen/SwipeHint.test.ts',
      'src/screen/PracticeSummarySheet.test.ts',
      'src/library/editor/RigGroup.test.tsx',
      'src/library/editor/MusicGroup.test.tsx',
      'src/screen/StatusStack.test.tsx',
      'src/screen/StatusVariant.test.tsx',
      'src/screen/useStatusRunRows.test.tsx',
      'src/screen/MetronomeScreen.test.tsx',
      'src/screen/CustomSounds.test.tsx',
      'src/screen/CustomSoundSheets.test.tsx',
      'src/screen/SoundSheets.test.tsx',
      'src/library/SetlistDetailScreen.test.tsx',
      'src/screen/useStepSong.test.tsx',
      'src/screen/SetlistSongsSheet.test.tsx',
      'src/screen/MetronomeAppBar.test.tsx',
      'src/screen/SkippedSongSnackbar.test.tsx',
      'src/library/songLists.test.tsx',
      'src/library/AllSongsScreen.test.tsx',
      'src/library/SetlistsScreen.test.tsx',
      'src/screen/PracticeSections.test.tsx',
      'src/screen/PolyStrip.test.tsx',
      'src/screen/SwipeTempoZone.test.tsx',
      'src/screen/frameSurfaces.test.tsx',
      'src/screen/PracticePill.test.tsx',
      'src/screen/MetronomeStartFailed.test.tsx',
    ],
    alias: {
      '@kitbag/core-native': stub('../core-native/src/pure.ts'),
      '@kitbag/core-design': stub('../core-design/src/pure.ts'),
      'react-native': stub('../core-state/src/testing/reactNativeStub.ts'),
      'expo-haptics': stub('../core-state/src/testing/expoHapticsStub.ts'),
      '@op-engineering/op-sqlite': stub(
        '../core-state/src/testing/opSqliteStub.ts',
      ),
    },
  },
});
