import {
  TOOL_ID_PATTERN,
  type ToolNavigation,
  type ToolRouteParams,
} from '@kitbag/core-plugin-api';
import {
  router,
  useFocusEffect,
  useLocalSearchParams,
  type Href,
} from 'expo-router';
import { useContext, useMemo, type EffectCallback } from 'react';

import { TOOL_ROUTES } from '../home/toolRoutes.ts';
import { HOST_ROUTE_KEYS, ToolParamsContext } from '../tools/toolParams.ts';
import { ROUTE_SEGMENT, TOOL_ROUTE_PREFIX } from './bundleContract.ts';

const SEPARATOR = '/';
const OWN_SEGMENT = new RegExp(`^${ROUTE_SEGMENT}$`);
const COMPILED_ROOTS: Readonly<
  Record<string, { readonly home: string } | undefined>
> = TOOL_ROUTES;

type SearchParams = Readonly<Record<string, string | string[] | undefined>>;

export function toolRoot(toolId: string): string {
  return COMPILED_ROOTS[toolId]?.home ?? `${TOOL_ROUTE_PREFIX}${toolId}`;
}

export function pathUnder(root: string, path: string): string {
  if (path === '') return root;
  const segments = path.split(SEPARATOR);
  if (!segments.every((segment) => OWN_SEGMENT.test(segment)))
    throw new Error(`[kitbag] "${path}" leaves the tool's routes`);
  return [root, ...segments].join(SEPARATOR);
}

function searchOf(search: SearchParams, routed: boolean): ToolRouteParams {
  return Object.fromEntries(
    Object.entries(search).filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === 'string' &&
        !(routed && HOST_ROUTE_KEYS.includes(entry[0])),
    ),
  );
}

function useParams(): ToolRouteParams {
  const matched = useContext(ToolParamsContext);
  const search = useLocalSearchParams<SearchParams>();
  return useMemo(
    () => ({ ...searchOf(search, matched !== null), ...matched }),
    [search, matched],
  );
}

function useFocus(effect: EffectCallback): void {
  useFocusEffect(effect);
}

export function navigationFor(toolId: string): ToolNavigation {
  const root = toolRoot(toolId);
  return {
    open: (path, params) => {
      const pathname = pathUnder(root, path);
      router.push(
        (params === undefined ? pathname : { pathname, params }) as Href,
      );
    },
    openTool: (id) => {
      if (!TOOL_ID_PATTERN.test(id))
        throw new Error(`[kitbag] invalid tool id "${id}"`);
      router.push(toolRoot(id) as Href);
    },
    useParams,
    useFocus,
  };
}
