import {
  newToolsOff,
  type ToolsHistory,
  type ToolsPersistence,
} from '@kitbag/core-state';

import {
  STARTS_ON_TOOL_IDS,
  TOOL_IDS_BEFORE_SWITCH_TRACKING,
} from '../home/registry.ts';
import type { StoredPreference } from '../runtime/storedPreference.ts';

const ON = 'true';
const OFF = 'false';
const FRESH_INSTALL_KEY = 'tools_fresh_install';

export function toolEnabledKey(toolId: string): string {
  return `tool_enabled_${toolId}`;
}

export function toolsHistory(
  downloadsTools: boolean,
  existingInstall: () => boolean,
): ToolsHistory {
  const history = {
    builtBeforeTracking: TOOL_IDS_BEFORE_SWITCH_TRACKING,
    existingInstall,
  };
  return downloadsTools
    ? history
    : { ...history, startsOn: STARTS_ON_TOOL_IDS };
}

function storedSwitches(stored: (key: string) => StoredPreference) {
  const switches = new Map<string, StoredPreference>();
  const switchFor = (toolId: string): StoredPreference => {
    const known = switches.get(toolId);
    if (known !== undefined) return known;
    const added = stored(toolEnabledKey(toolId));
    switches.set(toolId, added);
    return added;
  };
  return { switches, switchFor };
}

export function toolsPersistence(
  stored: (key: string) => StoredPreference,
  roster: readonly string[],
  history: ToolsHistory,
): ToolsPersistence {
  const { switches, switchFor } = storedSwitches(stored);
  const offAmong = (toolIds: readonly string[]) =>
    toolIds.filter((toolId) => switchFor(toolId).read() === OFF);
  const save = (off: readonly string[]) => {
    const toolIds = new Set([...roster, ...off, ...switches.keys()]);
    for (const toolId of toolIds)
      switchFor(toolId).write(off.includes(toolId) ? OFF : ON);
  };
  const load = () => {
    const storedIds = roster.filter(
      (toolId) => switchFor(toolId).read() !== undefined,
    );
    const storedOff = offAmong(roster);
    if (storedIds.length === roster.length) return storedOff;
    const off = [...storedOff, ...newToolsOff(roster, storedIds, history)];
    save(off);
    return off;
  };
  const storedSwitch = (toolId: string) => {
    const value =
      switches.get(toolId)?.read() ?? stored(toolEnabledKey(toolId)).read();
    if (value === ON) return true;
    return value === OFF ? false : undefined;
  };
  const freshInstall = () => {
    const fact = stored(FRESH_INSTALL_KEY);
    if (fact.read() === ON) return true;
    if (history.existingInstall()) return false;
    fact.write(ON);
    return true;
  };
  return { load, loadFor: offAmong, save, storedSwitch, freshInstall };
}
