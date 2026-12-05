import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_INSTALL_STAGE,
  KB_TOOL_REJECTION,
  KB_TOOL_STATUS_CHECK,
} from './generated/nativeConstants.gen.ts';
import {
  getKitbagTools,
  type ToolCatalogue,
  type ToolInstallEvent,
} from './NativeKitbagTools';
import { oneOf } from './knownCode.ts';

export { toolLifecycle, type ToolLifecycle } from './toolLifecycle.ts';

export type ToolInstallUpdate = Readonly<
  Omit<ToolInstallEvent, 'stage' | 'failure'> & {
    stage: KB_TOOL_INSTALL_STAGE;
    failure: KB_TOOL_REJECTION | null;
  }
>;

export type ToolStatusReport = Readonly<{
  outcome: KB_TOOL_STATUS_CHECK;
  newerKitbag: string | null;
}>;

export interface NativeToolInstaller {
  readonly downloads: () => Promise<KB_TOOL_DOWNLOADS>;
  readonly setDownloads: (downloads: KB_TOOL_DOWNLOADS) => Promise<void>;
  readonly catalogue: () => Promise<ToolCatalogue>;
  readonly install: (toolId: string, allowOlder: boolean) => Promise<boolean>;
  readonly cancel: (toolId: string) => void;
  readonly remove: (toolId: string) => Promise<void>;
  readonly onUpdate: (
    listener: (update: ToolInstallUpdate) => void,
  ) => () => void;
}

function update(event: ToolInstallEvent): ToolInstallUpdate | undefined {
  const stage = oneOf(KB_TOOL_INSTALL_STAGE, event.stage);
  const failure = oneOf(KB_TOOL_REJECTION, event.failure) ?? null;
  if (stage === undefined || (event.failure !== null && failure === null))
    return undefined;
  return { ...event, stage, failure };
}

function knownCode<T extends string>(
  codes: Readonly<Record<string, T>>,
  what: string,
  value: string,
): T {
  const code = oneOf(codes, value);
  if (code === undefined) throw new Error(`unknown ${what} ${value}`);
  return code;
}

async function readKnownCode<T extends string>(
  codes: Readonly<Record<string, T>>,
  what: string,
  read: () => Promise<string>,
): Promise<T> {
  return knownCode(codes, what, await read());
}

export async function checkToolStatus(): Promise<ToolStatusReport> {
  const result = await getKitbagTools().checkToolStatus();
  return {
    outcome: knownCode(
      KB_TOOL_STATUS_CHECK,
      'tool status check',
      result.outcome,
    ),
    newerKitbag: result.newerKitbag,
  };
}

function rejectionCode(error: unknown): KB_TOOL_REJECTION | undefined {
  const code: unknown = Reflect.get(Object(error), 'code');
  return typeof code === 'string' ? oneOf(KB_TOOL_REJECTION, code) : undefined;
}

export async function installBundledTool(
  toolId: string,
): Promise<KB_TOOL_REJECTION | null> {
  try {
    await getKitbagTools().installBundledTool(toolId);
    return null;
  } catch (error) {
    const code = rejectionCode(error);
    if (code === undefined) throw error;
    return code;
  }
}

export function nativeToolInstaller(): NativeToolInstaller {
  const tools = getKitbagTools();
  return {
    downloads: () =>
      readKnownCode(KB_TOOL_DOWNLOADS, 'tool downloads state', () =>
        tools.toolDownloads(),
      ),
    setDownloads: (value) => tools.setToolDownloads(value),
    catalogue: () => tools.toolCatalogue(),
    install: (toolId, allowOlder) => tools.installTool(toolId, allowOlder),
    cancel: (toolId) => {
      tools.cancelToolInstall(toolId);
    },
    remove: (toolId) => tools.removeTool(toolId),
    onUpdate: (listener) => {
      const subscription = tools.onToolInstall((event) => {
        const known = update(event);
        if (known !== undefined) listener(known);
      });
      return () => {
        subscription.remove();
      };
    },
  };
}
