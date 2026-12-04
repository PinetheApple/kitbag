import { TOOL_ID, type ToolHost } from '@kitbag/core-plugin-api';

export function register(host: ToolHost): string {
  host.store.createToolStore({ reps: 0 });
  return TOOL_ID;
}
