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

const NOTHING_STOPPED: readonly string[] = [];

const ids = (tools: readonly { readonly id: string }[]) =>
  tools.map((tool) => tool.id);

describe.each([
  { id: TOOL_ID.drone, name: 'Drone', icon: 'sound', route: '/drone' },
  {
    id: TOOL_ID.intonation,
    name: 'Intonation trainer',
    icon: 'polyrhythm',
    route: '/intonation',
  },
  {
    id: TOOL_ID.earTrainer,
    name: 'Ear trainer',
    icon: 'earTrainer',
    route: '/ear-trainer',
  },
] as const)('$name in the shell', ({ id, name, icon, route }) => {
  it('has a Home tile that opens its route', () => {
    const entry = HOME_TOOLS.find((tool) => tool.id === id);
    expect(entry).toMatchObject({
      name,
      icon,
      layout: '1x1',
      homeTile: { label: name, route },
    });
    expect(TOOL_ROUTES[id].home).toBe(route);
    expect(BUILT_TOOL_IDS).toContain(id);
  });

  it('moves to the More tools rows when its tile is hidden', () => {
    const hidden = applyArrangeAction(
      DEFAULT_ARRANGEMENT,
      id,
      ARRANGE_ACTION.hide,
    );
    const shown = shownArrangement(
      hidden,
      HOME_TOOLS,
      toolOnTest([], NOTHING_STOPPED),
    );
    expect(ids(moreTools(shown, HOME_TOOLS))).toContain(id);
  });

  it('shows on Home only while it is switched on', () => {
    const tiles = (off: string[]) =>
      shownArrangement(
        undefined,
        HOME_TOOLS,
        toolOnTest(off, NOTHING_STOPPED),
      ).map((tile) => tile.toolId);
    expect(tiles([])).toContain(id);
    expect(tiles([id])).not.toContain(id);
  });
});
