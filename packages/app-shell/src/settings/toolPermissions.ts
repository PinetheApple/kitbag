import type { IconName } from '@kitbag/core-design';
import type { ToolCatalogueTool } from '@kitbag/core-native';
import { isListed } from '@kitbag/core-state';

import { CAMERA, MICROPHONE, NOTIFICATION_ACCESS } from './toolPageText.ts';

export interface ToolPermission {
  readonly title: string;
  readonly icon: IconName;
}

const PERMISSIONS: ReadonlyMap<string, ToolPermission> = new Map([
  ['mic', { title: MICROPHONE, icon: 'mic' }],
  ['camera', { title: CAMERA, icon: 'camera' }],
  [
    'notificationListener',
    { title: NOTIFICATION_ACCESS, icon: 'notificationAccess' },
  ],
]);

export function toolPermissions(
  tool: ToolCatalogueTool,
): readonly ToolPermission[] | null {
  const capabilities =
    tool.installedManifest?.capabilities ??
    (isListed(tool) ? tool.capabilities : null);
  if (capabilities === null) return null;
  return capabilities.flatMap((capability) => {
    const permission = PERMISSIONS.get(capability);
    return permission === undefined ? [] : [permission];
  });
}
