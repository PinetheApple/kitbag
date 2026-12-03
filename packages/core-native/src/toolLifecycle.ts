import { KB_TOOL_LIFECYCLE } from './generated/nativeConstants.gen.ts';
import type { ToolCatalogueTool } from './NativeKitbagTools';

export type ToolLifecycle = Readonly<{
  state: KB_TOOL_LIFECYCLE;
  replacementAvailable: boolean;
}>;

export function oneOf<T extends string>(
  codes: Readonly<Record<string, T>>,
  value: string | null,
): T | undefined {
  return Object.values(codes).find((code) => code === value);
}

export function toolLifecycle(tool: ToolCatalogueTool): ToolLifecycle | null {
  const state = oneOf(KB_TOOL_LIFECYCLE, tool.lifecycle ?? null);
  if (state === undefined) return null;
  return { state, replacementAvailable: tool.replacementAvailable === true };
}
