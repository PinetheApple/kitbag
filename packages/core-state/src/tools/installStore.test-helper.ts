import type { ToolData, ToolDataRepository } from '@kitbag/core-db';
import {
  KB_TOOL_DOWNLOADS,
  type NativeToolInstaller,
  type ToolCatalogue,
  type ToolInstallUpdate,
} from '@kitbag/core-native';
import { vi } from 'vitest';

export function installUpdate(
  toolId: string,
  stage: ToolInstallUpdate['stage'],
  fields: Partial<ToolInstallUpdate> = {},
): ToolInstallUpdate {
  return {
    toolId,
    stage,
    receivedBytes: 0,
    totalBytes: 0,
    attempt: 1,
    failure: null,
    detail: null,
    neededBytes: 0,
    freeBytes: 0,
    ...fields,
  };
}

export function fakeInstaller(catalogue: () => ToolCatalogue) {
  let listener: ((update: ToolInstallUpdate) => void) | undefined;
  const native = {
    downloads: vi
      .fn<NativeToolInstaller['downloads']>()
      .mockResolvedValue(KB_TOOL_DOWNLOADS.on),
    setDownloads: vi
      .fn<NativeToolInstaller['setDownloads']>()
      .mockResolvedValue(undefined),
    catalogue: vi.fn<NativeToolInstaller['catalogue']>(() =>
      Promise.resolve(catalogue()),
    ),
    install: vi.fn<NativeToolInstaller['install']>().mockResolvedValue(true),
    cancel: vi.fn<NativeToolInstaller['cancel']>(),
    remove: vi.fn<NativeToolInstaller['remove']>().mockResolvedValue(undefined),
    onUpdate: vi.fn<NativeToolInstaller['onUpdate']>((next) => {
      listener = next;
      return () => undefined;
    }),
  } satisfies NativeToolInstaller;
  const send = (update: ToolInstallUpdate) => {
    listener?.(update);
  };
  return { native, send };
}

export function fakeToolData() {
  const list = vi.fn<ToolData['list']>().mockResolvedValue([]);
  const clear = vi.fn<ToolData['clear']>().mockResolvedValue(undefined);
  const forTool = vi
    .fn<ToolDataRepository['forTool']>()
    .mockReturnValue({ list, clear } as unknown as ToolData);
  return { list, clear, forTool };
}
