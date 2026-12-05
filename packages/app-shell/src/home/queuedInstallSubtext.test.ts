import { KB_TOOL_INSTALL_STAGE } from '@kitbag/core-native';
import type { ToolJob } from '@kitbag/core-state';
import { describe, expect, it } from 'vitest';

import {
  activeJob,
  queuedInstallSubtext,
  WAITING_TO_INSTALL,
} from './subtext.ts';

const RECEIVED = 600_000;
const TOTAL = 1_400_000;

const downloading: ToolJob = {
  stage: KB_TOOL_INSTALL_STAGE.downloading,
  receivedBytes: RECEIVED,
  totalBytes: TOTAL,
  failure: null,
  neededBytes: 0,
  freeBytes: 0,
};

describe('Home subtext while Install all runs (9e)', () => {
  const queued = { active: 'tuner', waiting: ['songs'], job: downloading };

  it('shows the bytes of the active install', () => {
    expect(queuedInstallSubtext('tuner', queued)).toBe(
      'Installing · 0.6 of 1.4 MB',
    );
  });

  it('shows Installing before the size is known', () => {
    expect(queuedInstallSubtext('tuner', { ...queued, job: undefined })).toBe(
      'Installing',
    );
  });

  it('shows Waiting to install for a queued tool', () => {
    expect(queuedInstallSubtext('songs', queued)).toBe(WAITING_TO_INSTALL);
  });

  it("ignores an earlier attempt's finished job for the active tool", () => {
    const failed = { ...downloading, stage: KB_TOOL_INSTALL_STAGE.failed };
    expect(activeJob({ tuner: failed }, 'tuner')).toBeUndefined();
    expect(activeJob({ tuner: downloading }, 'tuner')).toBe(downloading);
  });

  it('leaves a tool outside the queue alone', () => {
    expect(queuedInstallSubtext('stems', queued)).toBeUndefined();
  });
});
