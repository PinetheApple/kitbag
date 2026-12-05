import { HOME_ROUTE } from '@/home/toolRoutes';
import { TOOL_ROUTE_PREFIX } from '@/toolHost/bundleContract';

// An opened file is the intake's to route; as a link it would land on an unmatched screen.
const SYSTEM_FILE_SCHEMES: readonly string[] = ['content', 'file'];
const SCHEME_END = ':';
const LINK_SCHEME = /^[a-z][a-z0-9+.-]*:\/\/+/i;
const SEPARATOR = '/';
const QUERY_OR_FRAGMENT = /[?#]/;
const STAY = '';

// Never remove an id: links and shortcuts to a tool's old top-level route outlive its move under /t/.
export const RETIRED_TOOL_ROUTES: ReadonlySet<string> = new Set([
  'ear-trainer',
]);

export interface SystemPath {
  readonly path: string;
  readonly initial: boolean;
}

function retiredToolRoute(path: string): string | null {
  const route = path.replace(LINK_SCHEME, SEPARATOR);
  const suffixAt = route.search(QUERY_OR_FRAGMENT);
  const end = suffixAt < 0 ? route.length : suffixAt;
  const toolId = route.slice(SEPARATOR.length, end);
  if (!route.startsWith(SEPARATOR) || !RETIRED_TOOL_ROUTES.has(toolId))
    return null;
  return TOOL_ROUTE_PREFIX + toolId + route.slice(end);
}

export function redirectSystemPath({ path, initial }: SystemPath): string {
  const end = path.indexOf(SCHEME_END);
  const scheme = end < 0 ? '' : path.slice(0, end).toLowerCase();
  if (SYSTEM_FILE_SCHEMES.includes(scheme)) return initial ? HOME_ROUTE : STAY;
  return retiredToolRoute(path) ?? path;
}
