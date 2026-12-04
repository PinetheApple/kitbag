export interface ToolsHistory {
  readonly builtBeforeTracking: readonly string[];
  readonly existingInstall: () => boolean;
  readonly startsOn?: readonly string[];
}

export function newToolsOff(
  builtIds: readonly string[],
  storedIds: readonly string[],
  history: ToolsHistory,
): readonly string[] {
  const ranBefore =
    storedIds.some((toolId) => builtIds.includes(toolId)) ||
    history.existingInstall();
  if (!ranBefore) {
    const { startsOn = builtIds } = history;
    return builtIds.filter((toolId) => !startsOn.includes(toolId));
  }
  return builtIds.filter(
    (toolId) =>
      !storedIds.includes(toolId) &&
      !history.builtBeforeTracking.includes(toolId),
  );
}
