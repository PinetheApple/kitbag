import { KB_TOOL_DOWNLOADS } from '@kitbag/core-native';
import { NO_TOOL_DATA } from '@kitbag/core-state';
import { describe, expect, it, vi } from 'vitest';

import { catalogueTool } from './catalogueTool.test-helper.ts';
import { couldNotInstall } from './toolPageText.ts';
import {
  failureMessage,
  installOrOptIn,
  type InstallAbsentRoute,
} from './useInstallAbsent.ts';

const IDS = ['kept-tool', 'other-tool'];

function route(downloads: KB_TOOL_DOWNLOADS | null): InstallAbsentRoute {
  return {
    downloads,
    enqueue: vi.fn(),
    onOptIn: vi.fn(),
    onFailed: vi.fn(),
  };
}

describe('installing used-before tools', () => {
  it.each([KB_TOOL_DOWNLOADS.off, KB_TOOL_DOWNLOADS.unasked, null])(
    'opens the downloads opt-in instead of queueing when downloads are %s',
    (downloads) => {
      const given = route(downloads);
      installOrOptIn(IDS, given);
      expect(given.onOptIn).toHaveBeenCalledOnce();
      expect(given.enqueue).not.toHaveBeenCalled();
    },
  );

  it('queues the tools with their failure report when downloads are on', () => {
    const given = route(KB_TOOL_DOWNLOADS.on);
    installOrOptIn(IDS, given);
    expect(given.enqueue).toHaveBeenCalledWith(IDS, given.onFailed);
    expect(given.onOptIn).not.toHaveBeenCalled();
  });

  it('reports a failed tool by name with the could-not-install copy', () => {
    const showMessage = vi.fn<(message: string) => void>();
    const tool = catalogueTool('kept-tool', { name: 'Kept tool' });
    failureMessage([{ tool, data: NO_TOOL_DATA }], showMessage)('kept-tool');
    expect(showMessage).toHaveBeenCalledWith(couldNotInstall('Kept tool'));
  });
});
