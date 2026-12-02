import type { ToolsPersistence } from '@kitbag/core-state';

import type { StoredPreference } from '../runtime/storedPreference.ts';

const ON = 'true';
const OFF = 'false';

export function toolEnabledKey(toolId: string): string {
  return `tool_enabled_${toolId}`;
}

export function toolsPersistence(
  stored: (key: string) => StoredPreference,
  roster: readonly string[],
): ToolsPersistence {
  const switches = new Map<string, StoredPreference>();
  const switchFor = (toolId: string): StoredPreference => {
    const known = switches.get(toolId);
    if (known !== undefined) return known;
    const added = stored(toolEnabledKey(toolId));
    switches.set(toolId, added);
    return added;
  };
  const offAmong = (toolIds: readonly string[]) =>
    toolIds.filter((toolId) => switchFor(toolId).read() === OFF);
  return {
    load: () => offAmong(roster),
    loadFor: offAmong,
    save: (off) => {
      const toolIds = new Set([...roster, ...off, ...switches.keys()]);
      for (const toolId of toolIds)
        switchFor(toolId).write(off.includes(toolId) ? OFF : ON);
    },
  };
}
