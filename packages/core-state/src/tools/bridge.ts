import type { KB_TOOL_REJECTION, ToolCatalogue } from '@kitbag/core-native';

import { configuredStore } from '../configuredStore.ts';
import { absentTools, type ToolUseHistory } from './absent.ts';
import { findTool, isOnPhone } from './catalogue.ts';

export interface BridgeCards {
  readonly notice: readonly string[];
  readonly fallback: readonly string[];
  readonly dismissed: readonly string[];
}

export const NO_BRIDGE_CARDS: BridgeCards = {
  notice: [],
  fallback: [],
  dismissed: [],
};

export interface ToolBridgePersistence {
  readonly isDone: (toolId: string) => boolean;
  readonly markDone: (toolId: string) => void;
  readonly loadCards: () => BridgeCards;
  readonly saveCards: (cards: BridgeCards) => void;
}

export interface ToolBridgeRuntime {
  readonly persistence: ToolBridgePersistence;
  readonly installBundled: (
    toolId: string,
  ) => Promise<KB_TOOL_REJECTION | null>;
}

export interface BridgeLaunch {
  readonly bridged: readonly string[];
  readonly upgrading: boolean;
  readonly catalogue: ToolCatalogue | null;
  readonly builtIds: readonly string[];
  readonly history: ToolUseHistory;
}

export interface ToolBridgeStore {
  readonly cards: BridgeCards;
  readonly run: (launch: BridgeLaunch) => Promise<boolean>;
  readonly settle: (
    bridged: readonly string[],
    catalogue: ToolCatalogue | null,
  ) => void;
  readonly acknowledgeNotice: () => void;
  readonly dismissFallback: () => void;
}

const IN_MEMORY: ToolBridgeRuntime = {
  persistence: {
    isDone: () => false,
    markDone: () => undefined,
    loadCards: () => NO_BRIDGE_CARDS,
    saveCards: () => undefined,
  },
  installBundled: () => Promise.resolve(null),
};

function union(
  kept: readonly string[],
  added: readonly string[],
): readonly string[] {
  return [...kept, ...added.filter((toolId) => !kept.includes(toolId))];
}

function without(
  from: readonly string[],
  gone: readonly string[],
): readonly string[] {
  return from.filter((toolId) => !gone.includes(toolId));
}

async function installedFromBundle(
  installBundled: ToolBridgeRuntime['installBundled'],
  toolId: string,
): Promise<boolean> {
  try {
    return (await installBundled(toolId)) === null;
  } catch {
    return false;
  }
}

const bridge = configuredStore<ToolBridgeRuntime, ToolBridgeStore>(
  'Tool bridge',
  IN_MEMORY,
  ({ persistence, installBundled }, { getState, setState }) => {
    const saveCards = (cards: BridgeCards) => {
      setState({ cards });
      persistence.saveCards(cards);
    };

    const settle = (
      bridged: readonly string[],
      catalogue: ToolCatalogue | null,
    ) => {
      const onPhone = bridged.filter((toolId) => {
        const tool = findTool(catalogue, toolId);
        return tool !== undefined && isOnPhone(tool);
      });
      for (const toolId of onPhone)
        if (!persistence.isDone(toolId)) persistence.markDone(toolId);
      const { cards } = getState();
      if (cards.fallback.some((toolId) => onPhone.includes(toolId)))
        saveCards({ ...cards, fallback: without(cards.fallback, onPhone) });
    };

    const due = (launch: BridgeLaunch) =>
      absentTools(launch.catalogue, launch.builtIds, launch.history)
        .map(({ tool }) => tool.toolId)
        .filter(
          (toolId) =>
            launch.bridged.includes(toolId) && !persistence.isDone(toolId),
        );

    const run = async (launch: BridgeLaunch) => {
      if (!launch.upgrading) {
        launch.bridged.forEach(persistence.markDone);
        return false;
      }
      settle(launch.bridged, launch.catalogue);
      const installed: string[] = [];
      const failed: string[] = [];
      for (const toolId of due(launch)) {
        if (await installedFromBundle(installBundled, toolId)) {
          persistence.markDone(toolId);
          installed.push(toolId);
        } else failed.push(toolId);
      }
      if (installed.length === 0 && failed.length === 0) return false;
      const { cards } = getState();
      saveCards({
        ...cards,
        notice: union(cards.notice, installed),
        fallback: without(
          union(cards.fallback, without(failed, cards.dismissed)),
          installed,
        ),
      });
      return installed.length > 0;
    };

    return {
      cards: persistence.loadCards(),
      run,
      settle,
      acknowledgeNotice: () => {
        saveCards({ ...getState().cards, notice: [] });
      },
      dismissFallback: () => {
        const { cards } = getState();
        saveCards({
          ...cards,
          fallback: [],
          dismissed: union(cards.dismissed, cards.fallback),
        });
      },
    };
  },
);

export const createToolBridgeStore = bridge.create;
export const configureToolBridge = bridge.configure;
export const getToolBridgeStore = bridge.get;
