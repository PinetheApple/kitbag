import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, type ComponentType } from 'react';

import { HOME_ROUTE } from './toolRoutes.ts';
import { useToolOn } from './toolsOn.ts';

export type ToolIdSource = string | (() => string);

// Focus, not mount: a tool switched off under Settings leaves its screen in the
// stack, and it should not pull the user out of Settings.
export function gated(toolId: ToolIdSource, Body: ComponentType) {
  const useToolId = typeof toolId === 'string' ? () => toolId : toolId;
  return function GatedRoute() {
    const id = useToolId();
    const on = useToolOn()(id);
    const router = useRouter();
    useFocusEffect(
      useCallback(() => {
        if (!on) router.dismissTo(HOME_ROUTE);
      }, [on, router]),
    );
    return on ? <Body /> : null;
  };
}
