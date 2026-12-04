import type { OutputRouteKind } from '@kitbag/core-native';
import type { ToolOutputRoute } from '@kitbag/core-plugin-api';
import { useRouteLatency, type RouteLatencyStore } from '@kitbag/core-state';

const SPEAKER: OutputRouteKind = 'speaker';

export function outputRouteOf(routes: RouteLatencyStore): ToolOutputRoute {
  return {
    useOnSpeaker: () =>
      useRouteLatency(routes, (state) => state.live?.kind === SPEAKER),
  };
}
