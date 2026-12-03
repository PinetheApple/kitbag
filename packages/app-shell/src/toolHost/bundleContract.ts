export const TOOL_ROUTE_PREFIX = '/t/';
export const ROUTE_PARAM_SEGMENT = '\\[[A-Za-z0-9_-]+\\]';
export const TOOL_PERMISSIONS = [
  'mic',
  'camera',
  'notificationListener',
] as const;

export function toolGlobalPrefix(id: string): string {
  return `__kbt_${id.replaceAll('-', '_')}_`;
}
