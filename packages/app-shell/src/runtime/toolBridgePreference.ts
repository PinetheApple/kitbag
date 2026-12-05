import {
  NO_BRIDGE_CARDS,
  type BridgeCards,
  type ToolBridgePersistence,
} from '@kitbag/core-state';

import { PREFERENCE_FLAG, type StoredPreference } from './storedPreference';

export const BRIDGE_CARDS_KEY = 'tool_bridge_cards';

export function toolBridgedKey(toolId: string): string {
  return `tool_bridged_${toolId}`;
}

function ids(value: unknown): readonly string[] {
  return Array.isArray(value)
    ? value.filter((id): id is string => typeof id === 'string')
    : [];
}

export function parseBridgeCards(raw: string | undefined): BridgeCards {
  if (raw === undefined) return NO_BRIDGE_CARDS;
  try {
    const json: unknown = JSON.parse(raw);
    return {
      notice: ids(Reflect.get(Object(json), 'notice')),
      fallback: ids(Reflect.get(Object(json), 'fallback')),
      dismissed: ids(Reflect.get(Object(json), 'dismissed')),
    };
  } catch {
    return NO_BRIDGE_CARDS;
  }
}

export function toolBridgePersistence(
  stored: (key: string) => StoredPreference,
): ToolBridgePersistence {
  const cards = stored(BRIDGE_CARDS_KEY);
  return {
    isDone: (toolId) =>
      stored(toolBridgedKey(toolId)).read() === PREFERENCE_FLAG.on,
    markDone: (toolId) => {
      stored(toolBridgedKey(toolId)).write(PREFERENCE_FLAG.on);
    },
    loadCards: () => parseBridgeCards(cards.read()),
    saveCards: (next) => {
      cards.write(JSON.stringify(next));
    },
  };
}
