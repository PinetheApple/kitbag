import type { ToolDrone } from '@kitbag/core-plugin-api';

import { provideDrone } from '@/toolHost/droneSlot';

export function withProvidedDrone<
  Plugin extends { readonly id: string; readonly drone: ToolDrone },
>(plugin: Plugin): Plugin {
  provideDrone(plugin.id, plugin.drone);
  return plugin;
}
