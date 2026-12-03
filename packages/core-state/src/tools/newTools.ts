export interface ToolsHistory {
  readonly builtBeforeTracking: readonly string[];
  readonly existingInstall: () => boolean;
}

export function newToolsOff(
  builtIds: readonly string[],
  storedIds: readonly string[],
  history: ToolsHistory,
): readonly string[] {
  const ranBefore =
    storedIds.some((toolId) => builtIds.includes(toolId)) ||
    history.existingInstall();
  if (!ranBefore) return [];
  return builtIds.filter(
    (toolId) =>
      !storedIds.includes(toolId) &&
      !history.builtBeforeTracking.includes(toolId),
  );
}
