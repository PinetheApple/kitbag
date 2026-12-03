import { KB_TOOL_LIFECYCLE } from './generated/nativeConstants.gen.ts';
import { oneOf } from './knownCode.ts';
import type { ToolCatalogueTool } from './NativeKitbagTools';

export type ToolLifecycle = Readonly<{
  state: KB_TOOL_LIFECYCLE;
  replacementAvailable: boolean;
}>;

export function toolLifecycle(tool: ToolCatalogueTool): ToolLifecycle | null {
  const state = oneOf(KB_TOOL_LIFECYCLE, tool.lifecycle ?? null);
  if (state === undefined) return null;
  return { state, replacementAvailable: tool.replacementAvailable === true };
}
