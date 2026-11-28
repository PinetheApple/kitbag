import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { HOME_ROUTE } from '@/home/toolRoutes';

export default function NotFoundRoute() {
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
