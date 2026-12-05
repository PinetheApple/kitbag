import { INSTALL_START, type ToolInstallStore } from '@kitbag/core-state';

export async function installEach(
  toolIds: readonly string[],
  install: ToolInstallStore['install'],
  onOptIn: () => void,
): Promise<void> {
  for (const toolId of toolIds) {
    const start = await install(toolId).catch(() => null);
    if (start === INSTALL_START.optIn) {
      onOptIn();
      return;
    }
  }
}
