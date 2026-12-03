import type { IconName } from '@kitbag/core-design';
import type { ToolCatalogueTool } from '@kitbag/core-native';
import { isListed } from '@kitbag/core-state';

import { BUNDLE_RULES } from '../toolBuild/bundleRules.ts';
import {
  CAMERA,
  MICROPHONE,
  NOTIFICATION_ACCESS,
  PERMISSION_ASKED,
} from './toolPageText.ts';

export interface ToolPermission {
  readonly title: string;
  readonly icon: IconName;
  readonly subtitle?: string;
}

type PermissionName = (typeof BUNDLE_RULES.permissions)[number];

const PERMISSIONS: Readonly<Record<PermissionName, ToolPermission>> = {
  mic: { title: MICROPHONE, icon: 'mic', subtitle: PERMISSION_ASKED },
  camera: { title: CAMERA, icon: 'camera', subtitle: PERMISSION_ASKED },
  notificationListener: {
    title: NOTIFICATION_ACCESS,
    icon: 'notificationAccess',
    subtitle: PERMISSION_ASKED,
  },
};

function isPermissionName(name: string): name is PermissionName {
  return Object.hasOwn(PERMISSIONS, name);
}

function permission(capability: string): ToolPermission {
  return isPermissionName(capability)
    ? PERMISSIONS[capability]
    : { title: capability, icon: 'info' };
}

export function toolPermissions(
  tool: ToolCatalogueTool,
): readonly ToolPermission[] | null {
  const capabilities =
    tool.installedManifest?.capabilities ??
    (isListed(tool) ? tool.capabilities : null);
  return capabilities === null ? null : capabilities.map(permission);
}
