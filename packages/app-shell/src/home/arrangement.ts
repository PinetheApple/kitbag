import { isToolTileSize, type ToolTileSize } from '@kitbag/core-design';
import {
  hiddenTiles,
  hideTile,
  moveTile,
  reconcileArrangement,
  resizeTile,
  showTile,
  tilesFor,
  visibleTiles,
  withOffTiles,
  type ArrangedTile,
  type Arrangement,
  type SavedArrangement,
} from '@kitbag/core-state';

import {
  hasHomeTile,
  HOME_TOOLS,
  type BuiltTool,
  type HomeToolEntry,
  type ToolOnTest,
} from './registry.ts';
import type { HomeTools } from './useHomeTools.ts';

export type HomeArrangement = Arrangement<ToolTileSize>;
export type HomeTile = ArrangedTile<ToolTileSize>;

export type HomeToolList = readonly HomeToolEntry[];

export function defaultArrangement(tools: HomeToolList): HomeArrangement {
  return tools.flatMap((tool) =>
    tool.layout === 'row'
      ? []
      : [
          {
            toolId: tool.id,
            size: tool.layout,
            hidden: tool.shortcut === true,
          },
        ],
  );
}

export const DEFAULT_ARRANGEMENT = defaultArrangement(HOME_TOOLS);

export function homeArrangement(
  saved: SavedArrangement | undefined,
  tools: HomeToolList,
): HomeArrangement {
  return reconcileArrangement(saved, defaultArrangement(tools), isToolTileSize);
}

export function savedOnPhone(
  saved: SavedArrangement | undefined,
  home: HomeTools,
): SavedArrangement | undefined {
  if (saved === undefined || !home.ready) return saved;
  const kept = saved.filter((tile) => tile.toolId.length > 0);
  return kept.length === saved.length ? saved : kept;
}

function listedTest(tools: HomeToolList, isOn: ToolOnTest): ToolOnTest {
  return (toolId) =>
    (isOn(toolId) || toolId.length > 0) &&
    tools.some((tool) => tool.id === toolId);
}

export function shownArrangement(
  saved: SavedArrangement | undefined,
  tools: HomeToolList,
  isOn: ToolOnTest,
): HomeArrangement {
  return tilesFor(homeArrangement(saved, tools), listedTest(tools, isOn));
}

export function arrangedWithOff(
  saved: SavedArrangement | undefined,
  edited: HomeArrangement,
  tools: HomeToolList,
  isOn: ToolOnTest,
): HomeArrangement {
  return withOffTiles(
    homeArrangement(saved, tools),
    edited,
    listedTest(tools, isOn),
  );
}

export function toolFor(
  tile: HomeTile,
  tools: HomeToolList,
): HomeToolEntry | undefined {
  return tools.find((tool) => tool.id === tile.toolId);
}

export function moreTools(
  arrangement: HomeArrangement,
  tools: HomeToolList,
): BuiltTool[] {
  return hiddenTiles(arrangement)
    .flatMap((tile) => toolFor(tile, tools) ?? [])
    .filter(hasHomeTile);
}

export const ARRANGE_ACTION = {
  moveUp: 'moveUp',
  moveDown: 'moveDown',
  makeWide: 'makeWide',
  makeSingle: 'makeSingle',
  hide: 'hide',
  show: 'show',
} as const;

export type ArrangeActionName =
  (typeof ARRANGE_ACTION)[keyof typeof ARRANGE_ACTION];

const ACTION_LABEL: Readonly<Record<ArrangeActionName, string>> = {
  moveUp: 'Move up',
  moveDown: 'Move down',
  makeWide: 'Make 2×1',
  makeSingle: 'Make 1×1',
  hide: 'Hide',
  show: 'Show',
};

export interface ArrangeAction {
  readonly name: ArrangeActionName;
  readonly label: string;
}

const action = (name: ArrangeActionName): ArrangeAction => ({
  name,
  label: ACTION_LABEL[name],
});

export function arrangeActions(
  arrangement: HomeArrangement,
  tile: HomeTile,
): ArrangeAction[] {
  if (tile.hidden) return [action(ARRANGE_ACTION.show)];
  const visible = visibleTiles(arrangement);
  const index = visible.findIndex((t) => t.toolId === tile.toolId);
  const names: ArrangeActionName[] = [];
  if (index > 0) names.push(ARRANGE_ACTION.moveUp);
  if (index < visible.length - 1) names.push(ARRANGE_ACTION.moveDown);
  names.push(
    tile.size === '1x1' ? ARRANGE_ACTION.makeWide : ARRANGE_ACTION.makeSingle,
    ARRANGE_ACTION.hide,
  );
  return names.map(action);
}

export function applyArrangeAction(
  arrangement: HomeArrangement,
  toolId: string,
  name: ArrangeActionName,
): HomeArrangement {
  const index = visibleTiles(arrangement).findIndex((t) => t.toolId === toolId);
  switch (name) {
    case ARRANGE_ACTION.moveUp:
      return moveTile(arrangement, toolId, index - 1);
    case ARRANGE_ACTION.moveDown:
      return moveTile(arrangement, toolId, index + 1);
    case ARRANGE_ACTION.makeWide:
      return resizeTile(arrangement, toolId, '2x1');
    case ARRANGE_ACTION.makeSingle:
      return resizeTile(arrangement, toolId, '1x1');
    case ARRANGE_ACTION.hide:
      return hideTile(arrangement, toolId);
    case ARRANGE_ACTION.show:
      return showTile(arrangement, toolId);
  }
}
