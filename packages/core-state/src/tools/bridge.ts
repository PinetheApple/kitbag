import type { KB_TOOL_REJECTION, ToolCatalogue } from '@kitbag/core-native';

import { configuredStore } from '../configuredStore.ts';
import { unionIds, withoutIds } from '../idLists.ts';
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
  readonly catalogue: ToolCatalogue | null;
  readonly builtIds: readonly string[];
  readonly history: ToolUseHistory;
}

export interface BridgeOutcome {
  readonly installed: readonly string[];
  readonly failed: readonly string[];
}

export interface ToolBridgeStore {
  readonly cards: BridgeCards;
  readonly bridging: readonly string[];
  readonly run: (launch: BridgeLaunch) => Promise<BridgeOutcome>;
  readonly skip: (bridged: readonly string[]) => void;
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

function afterInstall(cards: BridgeCards, toolId: string): BridgeCards {
  return {
    ...cards,
    notice: unionIds(cards.notice, [toolId]),
    fallback: withoutIds(cards.fallback, [toolId]),
  };
}

function afterFailure(cards: BridgeCards, toolId: string): BridgeCards {
  if (cards.dismissed.includes(toolId)) return cards;
  return { ...cards, fallback: unionIds(cards.fallback, [toolId]) };
}

const bridge = configuredStore<ToolBridgeRuntime, ToolBridgeStore>(
  'Tool bridge',
  IN_MEMORY,
  ({ persistence, installBundled }, { getState, setState }) => {
    const saveCards = (cards: BridgeCards) => {
      if (cards === getState().cards) return;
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
        saveCards({ ...cards, fallback: withoutIds(cards.fallback, onPhone) });
    };

    const due = (launch: BridgeLaunch) =>
      absentTools(launch.catalogue, launch.builtIds, launch.history)
        .map(({ tool }) => tool.toolId)
        .filter(
          (toolId) =>
            launch.bridged.includes(toolId) && !persistence.isDone(toolId),
        );

    const bridgeOne = async (toolId: string) => {
      const installed = await installedFromBundle(installBundled, toolId);
      if (installed) persistence.markDone(toolId);
      const { cards } = getState();
      saveCards(
        installed ? afterInstall(cards, toolId) : afterFailure(cards, toolId),
      );
      setState({ bridging: withoutIds(getState().bridging, [toolId]) });
      return installed;
    };

    const run = async (launch: BridgeLaunch): Promise<BridgeOutcome> => {
      settle(launch.bridged, launch.catalogue);
      const toolIds = due(launch);
      setState({ bridging: toolIds });
      const installed: string[] = [];
      const failed: string[] = [];
      for (const toolId of toolIds)
        ((await bridgeOne(toolId)) ? installed : failed).push(toolId);
      return { installed, failed };
    };

    return {
      cards: persistence.loadCards(),
      bridging: [],
      run,
      skip: (bridged) => {
        bridged.forEach(persistence.markDone);
      },
      settle,
      acknowledgeNotice: () => {
        saveCards({ ...getState().cards, notice: [] });
      },
      dismissFallback: () => {
        const { cards } = getState();
        saveCards({
          ...cards,
          fallback: [],
          dismissed: unionIds(cards.dismissed, cards.fallback),
        });
      },
    };
  },
);

export const createToolBridgeStore = bridge.create;
export const configureToolBridge = bridge.configure;
export const getToolBridgeStore = bridge.get;
