import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { HOME_ROUTE } from './toolRoutes.ts';

export function HomeRedirect() {
  const router = useRouter();
  useFocusEffect(
    useCallback(
      function dismissToHome() {
        router.dismissTo(HOME_ROUTE);
      },
      [router],
    ),
  );
  return null;
}
