import { describe, expect, it } from 'vitest';

import {
  ARRANGE_ACTION,
  applyArrangeAction,
  DEFAULT_ARRANGEMENT,
  moreTools,
  shownArrangement,
} from './arrangement.ts';
import { BUILT_TOOL_IDS, HOME_TOOLS, TOOL_ID } from './registry.ts';
import { TOOL_ROUTES } from './toolRoutes.ts';
import { toolOnTest } from './toolsOn.ts';

const DRONE_ROUTE = '/drone';
const NOTHING_STOPPED: readonly string[] = [];

const ids = (tools: readonly { readonly id: string }[]) =>
  tools.map((tool) => tool.id);

describe('the Drone in the shell', () => {
  it('has a Home tile that opens its route', () => {
    const entry = HOME_TOOLS.find((tool) => tool.id === TOOL_ID.drone);
    expect(entry).toMatchObject({
      name: 'Drone',
      icon: 'sound',
      layout: '1x1',
      homeTile: { label: 'Drone', route: DRONE_ROUTE },
    });
    expect(TOOL_ROUTES[TOOL_ID.drone].home).toBe(DRONE_ROUTE);
    expect(BUILT_TOOL_IDS).toContain(TOOL_ID.drone);
  });

  it('moves to the More tools rows when its tile is hidden', () => {
    const hidden = applyArrangeAction(
      DEFAULT_ARRANGEMENT,
      TOOL_ID.drone,
      ARRANGE_ACTION.hide,
    );
    const shown = shownArrangement(hidden, toolOnTest([], NOTHING_STOPPED));
    expect(ids(moreTools(shown))).toContain(TOOL_ID.drone);
  });

  it('shows on Home only while it is switched on', () => {
    const tiles = (off: string[]) =>
      shownArrangement(undefined, toolOnTest(off, NOTHING_STOPPED)).map(
        (tile) => tile.toolId,
      );
    expect(tiles([])).toContain(TOOL_ID.drone);
    expect(tiles([TOOL_ID.drone])).not.toContain(TOOL_ID.drone);
  });
});
