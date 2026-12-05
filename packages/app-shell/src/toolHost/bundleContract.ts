export const TOOL_ROUTE_PREFIX = '/t/';
export const ROUTE_PARAM_SEGMENT = '\\[[A-Za-z0-9_-]+\\]';
export const PATH_SEGMENT = '[A-Za-z0-9_-][A-Za-z0-9._-]*';
export const ROUTE_SEGMENT = `(${PATH_SEGMENT}|${ROUTE_PARAM_SEGMENT})`;
export const TOOL_PERMISSIONS = [
  'mic',
  'camera',
  'notificationListener',
] as const;

export function toolGlobalPrefix(id: string): string {
  return `__kbt_${id.replaceAll('-', '_')}_`;
}
