import type { ToolDrone } from '@kitbag/core-plugin-api';
import { getToolsStore } from '@kitbag/core-state';

interface ProvidedDrone {
  readonly toolId: string;
  readonly drone: ToolDrone;
}

let provided: ProvidedDrone | undefined;

export function provideDrone(toolId: string, drone: ToolDrone): void {
  provided = { toolId, drone };
}

export function clearDrone(): void {
  provided = undefined;
}

function currentDrone(): ToolDrone | undefined {
  if (provided === undefined) return undefined;
  const switchedOff = getToolsStore().getState().off.includes(provided.toolId);
  return switchedOff ? undefined : provided.drone;
}

// Defined on the assembled host: spreading a host copies a getter's value once.
export function attachDrone<Host extends object>(
  host: Host,
): Host & { readonly drone?: ToolDrone } {
  return Object.defineProperty(host, 'drone', {
    get: currentDrone,
    enumerable: true,
  });
}
