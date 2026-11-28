import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { HOME_ROUTE } from '@/home/toolRoutes';

export default function NotFoundRoute() {
  const router = useRouter();
  const [hasScreenBelow] = useState(() => router.canDismiss());
  useFocusEffect(
    useCallback(
      function dismissToHome() {
        if (hasScreenBelow) router.dismissTo(HOME_ROUTE);
      },
      [hasScreenBelow, router],
    ),
  );
  return hasScreenBelow ? null : <Redirect href={HOME_ROUTE} />;
}
