import {
  endToolLoading,
  type ToolCatalogue,
  type ToolCatalogueTool,
  type ToolInstalledManifest,
  type ToolLoadResult,
} from '@kitbag/core-native';
import { isStopped, useLastTool, useToolInstall } from '@kitbag/core-state';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { HomeRedirect } from '@/home/HomeRedirect';
import { BUILT_TOOL_IDS, lastToolTile } from '@/home/registry';

import {
  downloadedToolHost,
  useCompiledTools,
} from './compiledToolsContext.ts';
import { catalogueFailure, loadFailure } from './toolFailure.ts';
import { ToolErrorBoundary } from './ToolErrorBoundary.tsx';
import { ToolFailureScreen } from './ToolFailureScreen.tsx';
import {
  findDownloadedTool,
  installedManifestOf,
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

function loadableManifest(
  tool: ToolCatalogueTool | undefined,
): ToolInstalledManifest | undefined {
  return tool === undefined || isStopped(tool)
    ? undefined
    : installedManifestOf(tool);
}

function useLoadEnded(
  id: string,
  result: ToolLoadResult | undefined,
  screenShown: boolean,
): void {
  useEffect(() => {
    if (result !== undefined && !screenShown) endToolLoading(id);
  }, [id, result, screenShown]);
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
  const tool =
    catalogue === null
      ? undefined
      : findDownloadedTool(catalogue, BUILT_TOOL_IDS, id);
  const manifest = loadableManifest(tool);
  const shownFailure = tool === undefined ? null : catalogueFailure(tool);
  const result = useToolLoad(
    id,
    manifest !== undefined && shownFailure === null,
    host,
  );
  const screen =
    result?.ok === true &&
    manifest !== undefined &&
    routesDeclared(result.plugin, manifest.routes)
      ? screenFor(result.plugin, segments)
      : undefined;
  const failure = shownFailure ?? loadFailure(result);
  useLoadEnded(id, result, screen !== undefined);
  useMarkUsed(id, catalogue, screen !== undefined);

  if (unreadable) return <HomeRedirect />;
  if (catalogue === null) return null;
  if (failure !== null)
    return <ToolFailureScreen toolId={id} failure={failure} />;
  if (manifest === undefined) return <HomeRedirect />;
  if (result === undefined) return null;
  if (screen === undefined) return <HomeRedirect />;
  return <ToolErrorBoundary key={id} toolId={id} screen={screen} />;
}
