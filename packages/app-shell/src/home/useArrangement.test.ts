// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import type { ToolCatalogue } from '@kitbag/core-native';
import {
  getHomeLayoutStore,
  getToolBreakerStore,
  getToolInstallStore,
  getToolsStore,
} from '@kitbag/core-state';
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  catalogueTool,
  installedManifest,
} from '../settings/catalogueTool.test-helper.ts';
import {
  ARRANGE_ACTION,
  applyArrangeAction,
  type HomeArrangement,
} from './arrangement.ts';
import { TOOL_ID } from './registry.ts';
import { useToolOn } from './toolsOn.ts';
import { useArrangement } from './useArrangement.ts';
import { useHomeTools } from './useHomeTools.ts';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const DRONE_ID = 'drone';
const DRONE_ROUTE = `/t/${DRONE_ID}`;

function catalogue(
  ...tools: ReturnType<typeof catalogueTool>[]
): ToolCatalogue {
  return {
    hostVersionName: null,
    indexProblem: null,
    highWaterProblem: null,
    tools,
  };
}

const INSTALLED = catalogue(
  catalogueTool(DRONE_ID, {
    installedVersion: '1.0.2',
    installedManifest: installedManifest({
      name: 'Drone',
      routes: [DRONE_ROUTE],
      homeTile: { label: 'Drone', route: DRONE_ROUTE },
    }),
  }),
);
const REMOVED = catalogue(catalogueTool(DRONE_ID));

let latest: ReturnType<typeof useArrangement> | undefined;
let renderer: ReactTestRenderer | undefined;

function Home() {
  latest = useArrangement(useHomeTools(), useToolOn());
  return null;
}

function arranged(): HomeArrangement {
  if (latest === undefined) throw new Error('Home did not render');
  return latest.arrangement;
}

function land(next: ToolCatalogue | null) {
  act(() => {
    getToolInstallStore().setState({ catalogue: next });
  });
}

const visibleIds = () =>
  arranged()
    .filter((tile) => !tile.hidden)
    .map((tile) => tile.toolId);

beforeEach(() => {
  getToolInstallStore().setState({ catalogue: null });
  getToolBreakerStore().setState({
    stopped: [],
    diedLoading: [],
    loaded: true,
  });
  getToolsStore().setState({ off: [] });
  getHomeLayoutStore().setState({ arrangement: undefined });
  act(() => {
    renderer = create(createElement(Home));
  });
});

afterEach(() => {
  act(() => {
    renderer?.unmount();
  });
  latest = undefined;
});

describe('Home arrangement as tools come and go', () => {
  it('brings a hidden tile that was removed back visible and last when it is reinstalled', () => {
    land(INSTALLED);
    act(() => {
      latest?.onArrange(
        applyArrangeAction(arranged(), DRONE_ID, ARRANGE_ACTION.hide),
      );
    });
    expect(visibleIds()).not.toContain(DRONE_ID);

    land(REMOVED);
    land(INSTALLED);

    expect(visibleIds().at(-1)).toBe(DRONE_ID);
  });

  it('keeps a saved tile of a tool it has not read yet', () => {
    const saved = [
      { toolId: TOOL_ID.metronome, size: '1x1', hidden: false },
      { toolId: DRONE_ID, size: '2x1', hidden: false },
    ];
    act(() => {
      getHomeLayoutStore().getState().arrange(saved);
    });
    expect(getHomeLayoutStore().getState().arrangement).toBe(saved);
  });
});
