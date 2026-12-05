import type {
  HomeSubtextContribution,
  ToolPlugin,
} from '@kitbag/core-plugin-api';
import {
  endToolLoading,
  type ToolCatalogue,
  type ToolCatalogueTool,
  type ToolInstalledManifest,
  type ToolLoadResult,
} from '@kitbag/core-native';
import {
  isStopped,
  useLastTool,
  useToolInstall,
  useToolSubtextCache,
} from '@kitbag/core-state';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { HomeRedirect } from '@/home/HomeRedirect';
import { BUILT_TOOL_IDS, lastToolTile } from '@/home/registry';
import { useAbsentTools } from '@/home/useHomeTools';
import { TOOL_PAGE_ROUTE, TOOL_PARAM } from '@/settings/settingsRoutes';

import { useCompiledTools } from './compiledToolsContext.ts';
import { catalogueFailure, loadFailure } from './toolFailure.ts';
import { ToolErrorBoundary } from './ToolErrorBoundary.tsx';
import { ToolFailureScreen } from './ToolFailureScreen.tsx';
import {
  findDownloadedTool,
  installedManifestOf,
  routeFor,
  routesDeclared,
} from './toolPaths.ts';
import { ToolParamsContext } from './toolParams.ts';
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

const pluginKeys = new WeakMap<ToolPlugin, string>();

let keyedPlugins = 0;

function pluginKey(plugin: ToolPlugin): string {
  let key = pluginKeys.get(plugin);
  if (key === undefined) {
    keyedPlugins += 1;
    key = String(keyedPlugins);
    pluginKeys.set(plugin, key);
  }
  return key;
}

function useHydrated(hydrated: () => Promise<boolean>): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void hydrated().then((read) => {
      if (live && read) setReady(true);
    });
    return () => {
      live = false;
    };
  }, [hydrated]);
  return ready;
}

function HomeSubtextKeeper({
  toolId,
  useHomeSubtext,
  hydrated,
}: {
  readonly toolId: string;
  readonly useHomeSubtext: HomeSubtextContribution;
  readonly hydrated: () => Promise<boolean>;
}) {
  const subtext = useHomeSubtext();
  const ready = useHydrated(hydrated);
  const remember = useToolSubtextCache((s) => s.remember);
  const forget = useToolSubtextCache((s) => s.forget);
  useEffect(() => {
    if (!ready) return;
    if (subtext === undefined) forget(toolId);
    else remember(toolId, subtext);
  }, [ready, toolId, subtext, remember, forget]);
  return null;
}

function CompiledToolRoute({ plugin }: { readonly plugin: ToolPlugin }) {
  const route = routeFor(plugin, useRouteSegments());
  const markUsed = useLastTool((s) => s.markUsed);
  const shown = route !== undefined;
  useEffect(() => {
    if (shown) markUsed(plugin.id);
  }, [plugin.id, shown, markUsed]);

  if (route === undefined) return <HomeRedirect />;
  return (
    <ToolParamsContext.Provider value={route.params}>
      <ToolErrorBoundary
        key={plugin.id}
        toolId={plugin.id}
        screen={route.screen}
        name={plugin.name}
      />
    </ToolParamsContext.Provider>
  );
}

function DownloadedToolRoute({ id }: { readonly id: string }) {
  const segments = useRouteSegments();
  const tools = useCompiledTools();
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
    tools,
  );
  const route =
    result?.ok === true &&
    manifest !== undefined &&
    routesDeclared(result.plugin, manifest.routes)
      ? routeFor(result.plugin, segments)
      : undefined;
  const screen = route?.screen;
  const failure = shownFailure ?? loadFailure(result);
  const absent = useAbsentTools().some(({ tool }) => tool.toolId === id);
  useLoadEnded(id, result, screen !== undefined);
  useMarkUsed(id, catalogue, screen !== undefined);

  if (unreadable) return <HomeRedirect />;
  if (catalogue === null) return null;
  if (absent)
    return (
      <Redirect
        href={{ pathname: TOOL_PAGE_ROUTE, params: { [TOOL_PARAM]: id } }}
      />
    );
  if (failure !== null)
    return <ToolFailureScreen toolId={id} failure={failure} />;
  if (manifest === undefined) return <HomeRedirect />;
  if (result === undefined) return null;
  if (route === undefined) return <HomeRedirect />;
  const plugin = result.ok ? result.plugin : undefined;
  return (
    <ToolParamsContext.Provider value={route.params}>
      <ToolErrorBoundary key={id} toolId={id} screen={route.screen}>
        {plugin?.useHomeSubtext === undefined ? null : (
          <HomeSubtextKeeper
            key={pluginKey(plugin)}
            toolId={id}
            useHomeSubtext={plugin.useHomeSubtext}
            hydrated={tools.hostOf(id).store.hydrated}
          />
        )}
      </ToolErrorBoundary>
    </ToolParamsContext.Provider>
  );
}

export function ToolRoute() {
  const id = useRouteToolId();
  const compiled = useCompiledTools().registered.find(
    (plugin) => plugin.id === id,
  );
  return compiled === undefined ? (
    <DownloadedToolRoute id={id} />
  ) : (
    <CompiledToolRoute plugin={compiled} />
  );
}
