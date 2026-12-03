import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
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

  it('has a route file gated by its switch', () => {
    const file = join(
      import.meta.dirname,
      '..',
      'app',
      `${route.slice(1)}.tsx`,
    );
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, 'utf8')).toContain(`gated(TOOL_ID.${id}`);
  });

  it('moves to the More tools rows when its tile is hidden', () => {
    const hidden = applyArrangeAction(
      DEFAULT_ARRANGEMENT,
      id,
      ARRANGE_ACTION.hide,
    );
    const shown = shownArrangement(hidden, toolOnTest([]));
    expect(ids(moreTools(shown))).toContain(id);
  });

  it('shows on Home only while it is switched on', () => {
    const tiles = (off: string[]) =>
      shownArrangement(undefined, toolOnTest(off)).map((tile) => tile.toolId);
    expect(tiles([])).toContain(id);
    expect(tiles([id])).not.toContain(id);
  });
});
