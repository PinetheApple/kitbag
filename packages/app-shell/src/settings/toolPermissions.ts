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

interface PermissionLook {
  readonly title: string;
  readonly icon: IconName;
}

export interface ToolPermission extends PermissionLook {
  readonly name: string;
  readonly subtitle?: string;
}

type PermissionName = (typeof BUNDLE_RULES.permissions)[number];

const PERMISSIONS: Readonly<Record<PermissionName, PermissionLook>> = {
  mic: { title: MICROPHONE, icon: 'mic' },
  camera: { title: CAMERA, icon: 'camera' },
  notificationListener: {
    title: NOTIFICATION_ACCESS,
    icon: 'notificationAccess',
  },
};

function isPermissionName(name: string): name is PermissionName {
  return Object.hasOwn(PERMISSIONS, name);
}

function permission(name: string): ToolPermission {
  return isPermissionName(name)
    ? { name, ...PERMISSIONS[name], subtitle: PERMISSION_ASKED }
    : { name, title: name, icon: 'info' };
}

export function toolPermissions(
  tool: ToolCatalogueTool,
): readonly ToolPermission[] | null {
  const capabilities =
    tool.installedManifest?.capabilities ??
    (isListed(tool) ? tool.capabilities : null);
  return capabilities === null
    ? null
    : [...new Set(capabilities)].map(permission);
}
