import {
  endToolLoading,
  type ToolCatalogue,
  type ToolLoadResult,
} from '@kitbag/core-native';
import {
  useLastTool,
  useToolBreaker,
  useToolInstall,
} from '@kitbag/core-state';
import { useLocalSearchParams } from 'expo-router';
import { createElement, useEffect, useMemo, useState } from 'react';

import { HomeRedirect } from '@/home/HomeRedirect';
import { BUILT_TOOL_IDS, lastToolTile } from '@/home/registry';

import {
  downloadedToolHost,
  useCompiledTools,
} from './compiledToolsContext.ts';
import {
  findInstalledManifest,
  routesDeclared,
  screenFor,
} from './toolPaths.ts';
import { useToolLoad } from './useToolLoad.ts';

interface ToolRouteParams {
  readonly tool?: string | string[];
  readonly path?: string | string[];
  readonly [key: string]: string | string[] | undefined;
}

const NO_SEGMENTS: readonly string[] = [];

export function useRouteToolId(): string {
  const { tool } = useLocalSearchParams<ToolRouteParams>();
  return typeof tool === 'string' ? tool : '';
}

function useRouteSegments(): readonly string[] {
  const { path } = useLocalSearchParams<ToolRouteParams>();
  if (path === undefined) return NO_SEGMENTS;
  return typeof path === 'string' ? [path] : path;
}

function useCatalogue() {
  const catalogue = useToolInstall((s) => s.catalogue);
  const refresh = useToolInstall((s) => s.refresh);
  const [unreadable, setUnreadable] = useState(false);
  useEffect(() => {
    if (catalogue !== null) return undefined;
    let live = true;
    void refresh().then((read) => {
      if (live && !read) setUnreadable(true);
    });
    return () => {
      live = false;
    };
  }, [catalogue, refresh]);
  return { catalogue, unreadable };
}

// Runs after the screen's own commit, so a first render that throws keeps the
// loading mark and the next start counts a death while loading.
function useLoadSettled(
  id: string,
  result: ToolLoadResult | undefined,
  shown: boolean,
): void {
  const reset = useToolBreaker((s) => s.reset);
  useEffect(() => {
    if (result === undefined) return;
    endToolLoading(id);
    if (shown) reset(id);
  }, [id, result, shown, reset]);
}

function useMarkUsed(
  id: string,
  catalogue: ToolCatalogue | null,
  shown: boolean,
): void {
  const markUsed = useLastTool((s) => s.markUsed);
  const tile = useMemo(
    () => (catalogue === null ? undefined : lastToolTile(catalogue, id)),
    [catalogue, id],
  );
  useEffect(() => {
    if (shown && tile !== undefined) markUsed(id, tile);
  }, [id, shown, tile, markUsed]);
}

export function ToolRoute() {
  const id = useRouteToolId();
  const segments = useRouteSegments();
  const host = downloadedToolHost(useCompiledTools().host);
  const { catalogue, unreadable } = useCatalogue();
  const manifest =
    catalogue === null
      ? undefined
      : findInstalledManifest(catalogue, BUILT_TOOL_IDS, id);
  const result = useToolLoad(id, manifest !== undefined, host);
  const screen =
    result?.ok === true &&
    manifest !== undefined &&
    routesDeclared(result.plugin, manifest.routes)
      ? screenFor(result.plugin, segments)
      : undefined;
  useLoadSettled(id, result, screen !== undefined);
  useMarkUsed(id, catalogue, screen !== undefined);

  if (unreadable) return <HomeRedirect />;
  if (catalogue === null) return null;
  if (manifest === undefined) return <HomeRedirect />;
  if (result === undefined) return null;
  return screen === undefined ? <HomeRedirect /> : createElement(screen);
}
