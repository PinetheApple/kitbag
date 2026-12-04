import type { ToolHost, ToolPlugin } from '@kitbag/core-plugin-api';

export function register(host: ToolHost): ToolPlugin {
  host.store.createToolStore({ reps: 0 });
  return { id: 'drill', name: 'Drill', icon: 'drill', routes: [] };
}
