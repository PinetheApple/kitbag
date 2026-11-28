import { snackbar, StartFailedSnackbar } from '@kitbag/core-design';
import { useMiniPlayerStartFailed } from '@kitbag/tool-library';
import { useDockHeight } from '@kitbag/tool-stems';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import {
  DockedMiniPlayer,
  type DockedMiniPlayerProps,
} from '../miniPlayer/DockedMiniPlayer.tsx';

function useDismissWhileAway(dismiss: () => void) {
  useFocusEffect(
    useCallback(() => {
      dismiss();
      return dismiss;
    }, [dismiss]),
  );
}

export function HomeDock(props: DockedMiniPlayerProps) {
  const { dockHeight, onDockLayout } = useDockHeight();
  const failure = useMiniPlayerStartFailed();
  useDismissWhileAway(failure.dismiss);
  return (
    <>
      <View onLayout={onDockLayout}>
        <DockedMiniPlayer {...props} />
      </View>
      <StartFailedSnackbar
        failedAt={failure.failedAt}
        bottom={dockHeight + snackbar.aboveDock}
        onTryAgain={failure.retry}
        onDismiss={failure.dismiss}
      />
    </>
  );
}
