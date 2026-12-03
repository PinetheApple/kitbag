import { endToolLoading, type ToolLoadResult } from '@kitbag/core-native';
import { useToolInstall } from '@kitbag/core-state';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { HomeRedirect } from '@/home/HomeRedirect';
import { BUILT_TOOL_IDS } from '@/home/registry';

import {
  downloadedToolHost,
  useCompiledTools,
} from './compiledToolsContext.ts';
import { brokenInstallFailure, loadFailure } from './toolFailure.ts';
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

function useLoadEnded(
  id: string,
  result: ToolLoadResult | undefined,
  mounting: boolean,
): void {
  useEffect(() => {
    if (result !== undefined && !mounting) endToolLoading(id);
  }, [id, result, mounting]);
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
  const manifest = installedManifestOf(tool);
  const result = useToolLoad(id, manifest !== undefined, host);
  const screen =
    result?.ok === true &&
    manifest !== undefined &&
    routesDeclared(result.plugin, manifest.routes)
      ? screenFor(result.plugin, segments)
      : undefined;
  const failure =
    tool === undefined
      ? null
      : (brokenInstallFailure(tool) ?? loadFailure(result));
  useLoadEnded(id, result, screen !== undefined);

  if (unreadable) return <HomeRedirect />;
  if (catalogue === null) return null;
  if (failure !== null)
    return <ToolFailureScreen toolId={id} failure={failure} />;
  if (manifest === undefined) return <HomeRedirect />;
  if (result === undefined) return null;
  if (screen === undefined) return <HomeRedirect />;
  return <ToolErrorBoundary key={id} toolId={id} screen={screen} />;
}
