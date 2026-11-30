import {
  snackbar,
  StartFailedSnackbar,
  useDropWhileAway,
} from '@kitbag/core-design';
import { useMiniPlayerStartFailure } from '@kitbag/core-state';
import { useIsFocused } from 'expo-router';
import { useCallback, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';

import {
  DockedMiniPlayer,
  type DockedMiniPlayerProps,
} from './DockedMiniPlayer.tsx';

export function HomeDock(props: DockedMiniPlayerProps) {
  const [dockHeight, setDockHeight] = useState(0);
  const onDockLayout = useCallback((event: LayoutChangeEvent) => {
    setDockHeight(event.nativeEvent.layout.height);
  }, []);
  const failure = useMiniPlayerStartFailure();
  useDropWhileAway(useIsFocused(), failure.dismiss);
  return (
    <>
      <View onLayout={onDockLayout}>
        <DockedMiniPlayer {...props} />
      </View>
      <StartFailedSnackbar
        failure={failure}
        bottom={dockHeight + snackbar.aboveDock}
      />
    </>
  );
}
