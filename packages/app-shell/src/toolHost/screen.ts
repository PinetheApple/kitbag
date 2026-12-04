import type { ToolScreen } from '@kitbag/core-plugin-api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBackOrHome } from '../runtime/backOrHome';

export const screen: ToolScreen = {
  useInsets: useSafeAreaInsets,
  useBack: useBackOrHome,
};
