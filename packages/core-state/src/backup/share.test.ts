import { CATEGORIES } from '@kitbag/core-db';
import { describe, expect, it, vi } from 'vitest';

import { memoryToolData } from '../toolStore/memoryToolData.test-helper.ts';
import { createPersistedToolStore } from '../toolStore/persistedToolStore.ts';
import type { BackupDeps } from './runtime.ts';
import {
  LIBRARY_BACKUP_FILE_NAME,
  saveLibraryBackup,
  setlistBackupFileName,
  shareLibraryBackup,
  shareSetlist,
} from './share.ts';

function deps() {
  const service = {
    summary: vi.fn(),
    export: vi.fn(() => Promise.resolve('{"library":true}')),
    exportSetlist: vi.fn(() => Promise.resolve('{"setlist":true}')),
    plan: vi.fn(),
    apply: vi.fn(),
    keptBeforeReplace: vi.fn(),
    keptBeforeReplaceAt: vi.fn(),
  };
  return {
    service: () => service,
    pick: vi.fn(),
    share: vi.fn(() => Promise.resolve()),
    save: vi.fn(() => Promise.resolve(true)),
    beforeRestore: vi.fn(() => Promise.resolve()),
    afterRestore: vi.fn(),
    calls: service,
  } satisfies BackupDeps & { calls: unknown };
}

describe('setlistBackupFileName', () => {
  it('names the file after the setlist in a path-safe form', () => {
    expect(setlistBackupFileName('Wedding set')).toBe(
      'kitbag_setlist_wedding-set.json',
    );
    expect(setlistBackupFileName('  Jazz / Standards!! ')).toBe(
      'kitbag_setlist_jazz-standards.json',
    );
    expect(setlistBackupFileName('Set 2 -- Late')).toBe(
      'kitbag_setlist_set-2-late.json',
    );
  });

  it('falls back when nothing path-safe is left', () => {
    expect(setlistBackupFileName('★★★')).toBe('kitbag_setlist_setlist.json');
    expect(setlistBackupFileName('')).toBe('kitbag_setlist_setlist.json');
  });

  it('bounds a long name', () => {
    expect(setlistBackupFileName('a'.repeat(300)).length).toBeLessThanOrEqual(
      128,
    );
  });
});

describe('sharing', () => {
  it('backs up every category through the share sheet', async () => {
    const d = deps();
    await shareLibraryBackup(d);
    expect(d.calls.export).toHaveBeenCalledWith(CATEGORIES);
    expect(d.share).toHaveBeenCalledExactlyOnceWith(
      LIBRARY_BACKUP_FILE_NAME,
      '{"library":true}',
    );
  });

  it('exports one setlist by its identity', async () => {
    const d = deps();
    await shareSetlist({ uuid: 'abc', name: 'Wedding set' }, d);
    expect(d.calls.exportSetlist).toHaveBeenCalledWith('abc');
    expect(d.share).toHaveBeenCalledExactlyOnceWith(
      'kitbag_setlist_wedding-set.json',
      '{"setlist":true}',
    );
  });
});

describe('saving', () => {
  it('saves the bytes and file name sharing would hand over', async () => {
    const d = deps();
    await shareLibraryBackup(d);
    await saveLibraryBackup(d);
    expect(d.save.mock.calls).toEqual(d.share.mock.calls);
    expect(d.save).toHaveBeenCalledOnce();
  });

  it('reports whether the user saved or cancelled', async () => {
    const d = deps();
    await expect(saveLibraryBackup(d)).resolves.toBe(true);
    d.save.mockResolvedValueOnce(false);
    await expect(saveLibraryBackup(d)).resolves.toBe(false);
  });

  it('passes a failed write on to the caller', async () => {
    const d = deps();
    d.save.mockRejectedValueOnce(new Error('E_SAVE_FAILED'));
    await expect(saveLibraryBackup(d)).rejects.toThrow('E_SAVE_FAILED');
  });
});

describe('tool settings in a library backup', () => {
  it.each([
    ['shared', shareLibraryBackup],
    ['saved', saveLibraryBackup],
  ])('writes a pending tool setting before it is %s', async (_how, backUp) => {
    const { data, rows } = memoryToolData();
    const tool = createPersistedToolStore(
      { root: 'A' },
      { data, key: 'settings', onError: vi.fn() },
    );
    await tool.hydrated;
    tool.setState({ root: 'D' });
    const d = deps();
    let exported: string | undefined;
    d.calls.export.mockImplementationOnce(() => {
      exported = rows.get('settings');
      return Promise.resolve('{}');
    });
    await backUp(d);
    expect(exported).toBe('{"root":"D"}');
  });
});
