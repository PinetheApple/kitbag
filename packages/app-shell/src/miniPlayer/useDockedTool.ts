import type { Href } from 'expo-router';

import type {
  MiniPlayerContribution,
  ToolPlugin,
} from '@kitbag/core-plugin-api';

import { BUILT_TOOLS } from '@/home/registry';
import { useToolOn } from '@/home/toolsOn';
import { useCompiledTools } from '@/tools/compiledToolsContext';

export interface DockableTool {
  readonly id: string;
  readonly route: Href;
  readonly miniPlayer: MiniPlayerContribution;
}

function dockable(tools: readonly ToolPlugin[]): DockableTool[] {
  return tools.flatMap(({ id, miniPlayer }) => {
    const route = BUILT_TOOLS.find((tool) => tool.id === id)?.homeTile.route;
    if (miniPlayer === undefined || route === undefined) return [];
    return [{ id, route: route as Href, miniPlayer }];
  });
}

export function useDockedTool(): DockableTool | undefined {
  const isOn = useToolOn();
  const tools = dockable(useCompiledTools().registered);
  const candidates = tools.map((tool) => ({
    tool,
    shown: tool.miniPlayer.useShown(),
  }));
  return candidates.find((entry) => entry.shown && isOn(entry.tool.id))?.tool;
}
