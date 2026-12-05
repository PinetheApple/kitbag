import { HOME_ROUTE } from '@/home/toolRoutes';
import { TOOL_ROUTE_PREFIX } from '@/toolHost/bundleContract';

const SYSTEM_FILE_SCHEMES: readonly string[] = ['content', 'file'];
const SCHEME_END = ':';
const LINK_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
const SEPARATOR = '/';
const QUERY = /[?#]/;
const STAY = '';

// Frozen: each top-level route a tool served before it moved under /t/<id>.
export const RETIRED_TOOL_ROUTES: Readonly<Record<string, string>> = {
  'ear-trainer': 'ear-trainer',
};

export interface SystemPath {
  readonly path: string;
  readonly initial: boolean;
}

function retiredToolRoute(path: string): string | null {
  const route = path.replace(LINK_SCHEME, SEPARATOR);
  const queryAt = route.search(QUERY);
  const end = queryAt < 0 ? route.length : queryAt;
  const [, root = '', ...rest] = route.slice(0, end).split(SEPARATOR);
  const toolId = Object.hasOwn(RETIRED_TOOL_ROUTES, root)
    ? RETIRED_TOOL_ROUTES[root]
    : undefined;
  if (toolId === undefined) return null;
  const target = [TOOL_ROUTE_PREFIX + toolId, ...rest].join(SEPARATOR);
  return target + route.slice(end);
}

// An opened file is the intake's to route; as a link it would land on an unmatched screen.
export function redirectSystemPath({ path, initial }: SystemPath): string {
  const end = path.indexOf(SCHEME_END);
  const scheme = end < 0 ? '' : path.slice(0, end).toLowerCase();
  if (SYSTEM_FILE_SCHEMES.includes(scheme)) return initial ? HOME_ROUTE : STAY;
  return retiredToolRoute(path) ?? path;
}
