import type {
  ToolDrone,
  ToolNavigation,
  ToolPlugin,
} from '@kitbag/core-plugin-api';
import { polyRatioLabel } from '@kitbag/core-state';
import { countInLabel, useCustomSoundViews } from '@kitbag/tool-metronome';

import { TOOL_ID } from '@/home/toolRoutes';
import { listening } from '@/listening/listening';
import { useDroneAbsent } from '@/runtime/useTrainerDrone';
import { routeLatency } from '@/settings/rigRuntime';
import { attachDrone } from '@/toolHost/droneSlot';
import { hostFor, type ScopedToolHost } from '@/toolHost/hostFor';
import { navigationFor } from '@/toolHost/navigation';
import { outputRouteOf } from '@/toolHost/outputRoute';
import { practiceOf } from '@/toolHost/practice';
import { screen } from '@/toolHost/screen';
import { toolHost } from '@/toolHost/toolHost';
import { withProvidedDrone } from '@/tools/providedDrone';

const metronome = { countInLabel, polyRatioLabel, useCustomSoundViews };

const shared = {
  ...toolHost,
  listening,
  metronome,
  practice: practiceOf(metronome),
  screen,
  useDroneAbsent,
  outputRoute: outputRouteOf(routeLatency),
};

export type CompiledToolHost = ScopedToolHost<typeof shared> & {
  readonly navigation: ToolNavigation;
  readonly drone?: ToolDrone;
};

type Register = (host: CompiledToolHost) => ToolPlugin;

export type CompiledRegistration<R extends Register> = readonly [
  id: string,
  register: R,
];

type AnyRegistration = CompiledRegistration<Register>;

type Registrations<T> = {
  readonly [K in keyof T]: AnyRegistration | undefined;
};

type PluginOf<E> =
  E extends CompiledRegistration<infer R extends Register>
    ? ReturnType<R>
    : never;

type CompiledPlugins<T> = { readonly [K in keyof T]: PluginOf<T[K]> };

const hosts = new Map<string, CompiledToolHost>();

function hostOf(toolId: string): CompiledToolHost {
  const cached = hosts.get(toolId);
  if (cached) return cached;
  const built = attachDrone({
    ...hostFor(toolId, shared),
    navigation: navigationFor(toolId),
  });
  hosts.set(toolId, built);
  return built;
}

function providesDrone(
  plugin: ToolPlugin,
): plugin is ToolPlugin & { readonly drone: ToolDrone } {
  return (
    plugin.id === TOOL_ID.drone &&
    'drone' in plugin &&
    plugin.drone !== undefined
  );
}

function registerPlugin([id, register]: AnyRegistration): ToolPlugin {
  const plugin = register(hostOf(id));
  return providesDrone(plugin) ? withProvidedDrone(plugin) : plugin;
}

export function assembleCompiledTools<T extends Registrations<T>>(
  registrations: T,
) {
  const entries = Object.entries<AnyRegistration | undefined>(
    registrations,
  ).flatMap(([key, registration]) =>
    registration === undefined
      ? []
      : [[key, registerPlugin(registration)] as const],
  );
  const plugins = Object.fromEntries(entries) as CompiledPlugins<T>;
  // Consumers call each plugin's hooks over this list every render, so it must stay fixed per build.
  const list: readonly ToolPlugin[] = entries.map(([, plugin]) => plugin);
  return { hostOf, ...plugins, registered: list };
}
