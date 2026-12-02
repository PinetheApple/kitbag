import { KB_TOOL_DOWNLOADS, KB_TOOL_REJECTION } from '@kitbag/core-native';
import { act } from 'react';
import { describe, expect, it } from 'vitest';

import { CANCEL } from './dataFolderText.ts';
import {
  BROKEN,
  button,
  clear,
  emit,
  hasButton,
  ID,
  INSTALLED,
  isHost,
  list,
  mount,
  native,
  onOptIn,
  onRemoved,
  press,
  rendered,
  rowLabels,
  STAGE,
  TOOL,
} from './toolPage.test-helper.ts';
import {
  ALSO_DELETE_DATA,
  BUILT_FOR_LABEL,
  CHECKING,
  DELETE_DATA,
  DOWNLOAD_SIZE_LABEL,
  DOWNLOADING,
  KEPT_LABEL,
  REMOVE,
  REMOVE_AND_DELETE,
  TRY_AGAIN,
  VERSION_LABEL,
} from './toolPageText.ts';

describe('installing from the tool page', () => {
  it('opens the opt-in instead of installing while downloads were never asked', async () => {
    native.downloads.mockResolvedValue(KB_TOOL_DOWNLOADS.unasked);
    const root = await mount(TOOL);
    await press(button(root, 'Install'));
    expect(native.install).not.toHaveBeenCalled();
    expect(onOptIn).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('shows the download, the check, then a failed check with Try again', async () => {
    const root = await mount(TOOL);
    await press(button(root, 'Install'));
    expect(native.install).toHaveBeenCalledExactlyOnceWith(ID, false);

    emit(STAGE.downloading, { receivedBytes: 900_000 });
    expect(rendered()).toContain(DOWNLOADING);
    expect(rendered()).toContain('0.9 of 1.6 MB');

    emit(STAGE.checking);
    expect(rendered()).toContain(CHECKING);
    expect(root.findByType('LinearProgress' as never).props.percent).toBeNull();

    emit(STAGE.failed, { failure: KB_TOOL_REJECTION.signature });
    expect(rendered()).toContain('Not installed: the check failed');
    expect(hasButton(root, TRY_AGAIN)).toBe(true);
  });

  it('cancels a running download through native', async () => {
    const root = await mount(TOOL);
    await press(button(root, 'Install'));
    emit(STAGE.downloading, { receivedBytes: 1 });
    await press(button(root, CANCEL));
    expect(native.cancel).toHaveBeenCalledExactlyOnceWith(ID);
  });
});

describe('a broken install on the tool page', () => {
  it('lists the version, download size and the release it was built for when installable', async () => {
    const root = await mount(TOOL);
    expect(rowLabels(root)).toEqual(
      expect.arrayContaining([
        VERSION_LABEL,
        DOWNLOAD_SIZE_LABEL,
        BUILT_FOR_LABEL,
      ]),
    );
  });

  it('offers Reinstall and Remove, with no Built for line and no kept data', async () => {
    list.mockResolvedValue([
      { key: 'take', value: '1', updatedAt: new Date(0) },
    ]);
    const root = await mount(BROKEN);
    expect(hasButton(root, 'Reinstall · 1.6 MB')).toBe(true);
    expect(hasButton(root, REMOVE)).toBe(true);
    expect(rowLabels(root)).not.toContain(BUILT_FOR_LABEL);
    expect(rowLabels(root)).not.toContain(KEPT_LABEL);
  });

  it('shows no empty version or zero download size when the index does not list it', async () => {
    const root = await mount({ ...BROKEN, version: null, sizeBytes: 0 });
    expect(rowLabels(root)).not.toContain(VERSION_LABEL);
    expect(rowLabels(root)).not.toContain(DOWNLOAD_SIZE_LABEL);
    expect(hasButton(root, REMOVE)).toBe(true);
  });
});

describe('removing from the tool page', () => {
  it('removes the tool and keeps its data by default', async () => {
    list.mockResolvedValue([
      { key: 'take', value: '1', updatedAt: new Date(0) },
    ]);
    const root = await mount(INSTALLED);
    await press(button(root, REMOVE));
    await press(
      root
        .find((n) => isHost(n, 'Sheet'))
        .find((n) => isHost(n, 'Button') && n.props.label === REMOVE),
    );
    expect(native.remove).toHaveBeenCalledExactlyOnceWith(ID);
    expect(clear).not.toHaveBeenCalled();
    expect(onRemoved).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('says so when the remove fails, and stays on the page', async () => {
    native.remove.mockRejectedValue(new Error(KB_TOOL_REJECTION.io));
    const root = await mount(INSTALLED);
    await press(button(root, REMOVE));
    await press(
      root
        .find((n) => isHost(n, 'Sheet'))
        .find((n) => isHost(n, 'Button') && n.props.label === REMOVE),
    );
    expect(onRemoved).not.toHaveBeenCalled();
    expect(rendered()).toContain('Could not remove Practice recorder.');
  });

  it('deletes the data after removing when the box is ticked', async () => {
    list.mockResolvedValue([
      { key: 'take', value: '1', updatedAt: new Date(0) },
    ]);
    const root = await mount(INSTALLED);
    await press(button(root, REMOVE));
    await act(async () => {
      (
        root.find((n) => isHost(n, 'EditCheckRow')).props.onToggle as () => void
      )();
      await Promise.resolve();
    });
    expect(root.find((n) => isHost(n, 'EditCheckRow')).props.label).toBe(
      ALSO_DELETE_DATA,
    );
    await press(button(root, REMOVE_AND_DELETE));
    expect(native.remove.mock.invocationCallOrder[0]).toBeLessThan(
      clear.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it('asks before deleting the data a removed tool left (6e)', async () => {
    list.mockResolvedValue([
      { key: 'take', value: '1', updatedAt: new Date(0) },
    ]);
    const root = await mount(TOOL);
    await press(button(root, DELETE_DATA));
    expect(clear).not.toHaveBeenCalled();
    const sheet = root.find((n) => isHost(n, 'Sheet'));
    expect(sheet.props.title).toBe("Delete Practice recorder's data?");
    await press(
      sheet.find((n) => isHost(n, 'Button') && n.props.label === DELETE_DATA),
    );
    expect(clear).toHaveBeenCalledOnce();
    expect(native.remove).not.toHaveBeenCalled();
    expect(native.install).not.toHaveBeenCalled();
  });

  it('keeps the data when the delete is cancelled', async () => {
    list.mockResolvedValue([
      { key: 'take', value: '1', updatedAt: new Date(0) },
    ]);
    const root = await mount(TOOL);
    await press(button(root, DELETE_DATA));
    const sheet = root.find((n) => isHost(n, 'Sheet'));
    await press(
      sheet.find((n) => isHost(n, 'Button') && n.props.label === CANCEL),
    );
    expect(clear).not.toHaveBeenCalled();
    expect(root.findAll((n) => isHost(n, 'Sheet'))).toHaveLength(0);
  });
});
