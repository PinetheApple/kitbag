import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { HOME_ROUTE } from '@/home/toolRoutes';

export function useBackOrHome(): () => void {
  const router = useRouter();
  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(HOME_ROUTE);
  }, [router]);
}
