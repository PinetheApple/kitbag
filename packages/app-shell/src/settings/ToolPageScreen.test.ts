import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_REJECTION,
  type ToolCatalogueTool,
} from '@kitbag/core-native';
import {
  CANCEL_LABEL,
  DELETE_LABEL,
  REMOVE_LABEL,
  TRY_AGAIN_LABEL,
} from '@kitbag/core-design';
import { getToolBreakerStore } from '@kitbag/core-state';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  catalogueTool,
  installedManifest,
} from './catalogueTool.test-helper.ts';
import { BUILT_TOOLS } from '../home/registry.ts';
import {
  BROKEN,
  button,
  clear,
  emit,
  hasButton,
  ID,
  infoRows,
  INSTALLED,
  isHost,
  list,
  mount,
  native,
  onOpen,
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
  DOWNLOAD_SIZE_LABEL,
  DOWNLOADING,
  KEPT_LABEL,
  NOT_AVAILABLE,
  ON_THIS_PHONE_LABEL,
  OPEN_NOW,
  REMOVE_AND_DELETE,
  REMOVE_ANYWAY,
  removeBody,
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
    expect(hasButton(root, TRY_AGAIN_LABEL)).toBe(true);
  });

  it('cancels a running download through native', async () => {
    const root = await mount(TOOL);
    await press(button(root, 'Install'));
    emit(STAGE.downloading, { receivedBytes: 1 });
    await press(button(root, CANCEL_LABEL));
    expect(native.cancel).toHaveBeenCalledExactlyOnceWith(ID);
  });
});

describe('installing a tool that needs another tool', () => {
  const CHORDS = catalogueTool('chords', {
    name: 'Chord finder',
    sizeBytes: 700_000,
    hasHomeTile: true,
  });
  const NEEDS_CHORDS = { ...TOOL, requires: [CHORDS.toolId] };

  it('installs the requirement first, then the tool, from Install both (3c)', async () => {
    const root = await mount(NEEDS_CHORDS, [CHORDS]);
    await press(button(root, 'Install both · 2.3 MB'));
    await vi.waitFor(() => {
      expect(native.install).toHaveBeenCalledExactlyOnceWith(
        CHORDS.toolId,
        false,
      );
    });

    emit(STAGE.installed, { toolId: CHORDS.toolId });
    await vi.waitFor(() => {
      expect(native.install).toHaveBeenLastCalledWith(ID, false);
    });
  });

  it('shows the requirement downloading in the dock (C1)', async () => {
    const root = await mount(NEEDS_CHORDS, [CHORDS]);
    await press(button(root, 'Install both'));
    await vi.waitFor(() => {
      expect(native.install).toHaveBeenCalled();
    });
    emit(STAGE.downloading, {
      toolId: CHORDS.toolId,
      receivedBytes: 280_000,
      totalBytes: 700_000,
    });
    const stage = root.find(
      (n) =>
        isHost(n, 'Text') &&
        n.props.children === 'Downloading Chord finder · 40%',
    );
    expect(
      stage.parent
        ?.findAll((n) => isHost(n, 'Text'))
        .map((n) => n.props.children as unknown),
    ).toEqual(['Downloading Chord finder · 40%', '280 of 700 KB']);
  });

  it('installs only the tool while its requirement installs on its own', async () => {
    const root = await mount(NEEDS_CHORDS, [CHORDS]);
    emit(STAGE.downloading, { toolId: CHORDS.toolId, receivedBytes: 1 });
    expect(hasButton(root, 'Install · 1.6 MB')).toBe(true);
  });

  it('names a built-in requirement as on this phone (C2)', async () => {
    const [builtIn] = BUILT_TOOLS;
    if (builtIn === undefined) throw new Error('no built-in tool');
    const root = await mount({ ...TOOL, requires: [builtIn.id] });
    expect(infoRows(root)).toContainEqual([builtIn.name, ON_THIS_PHONE_LABEL]);
    expect(hasButton(root, 'Install · 1.6 MB')).toBe(true);
  });

  it('turns Install off while the requirement is not available (C3)', async () => {
    const root = await mount(NEEDS_CHORDS, [{ ...CHORDS, version: null }]);
    const install = root.find(
      (n) => isHost(n, 'Button') && n.props.label === 'Install',
    );
    expect(install.props.disabled).toBe(true);
    expect(rendered()).toContain('Practice recorder needs Chord finder');
    const row = root.find(
      (n) => isHost(n, 'RowText') && n.props.subtitle === NOT_AVAILABLE,
    );
    expect(row.props.subtitleTone).toBe('warning');
    const icon = root.find(
      (n) => isHost(n, 'Icon') && n.props.name === 'warning',
    );
    expect(icon.props).toMatchObject({ size: 'chevron', color: 'amber' });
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
    expect(hasButton(root, REMOVE_LABEL)).toBe(true);
    expect(rowLabels(root)).not.toContain(BUILT_FOR_LABEL);
    expect(rowLabels(root)).not.toContain(KEPT_LABEL);
  });

  it('shows no empty version or zero download size when the index does not list it', async () => {
    const root = await mount({ ...BROKEN, version: null, sizeBytes: 0 });
    expect(rowLabels(root)).not.toContain(VERSION_LABEL);
    expect(rowLabels(root)).not.toContain(DOWNLOAD_SIZE_LABEL);
    expect(hasButton(root, REMOVE_LABEL)).toBe(true);
  });
});

describe('removing from the tool page', () => {
  it('removes the tool and keeps its data by default', async () => {
    list.mockResolvedValue([
      { key: 'take', value: '1', updatedAt: new Date(0) },
    ]);
    const root = await mount(INSTALLED);
    await press(button(root, REMOVE_LABEL));
    await press(
      root
        .find((n) => isHost(n, 'Sheet'))
        .find((n) => isHost(n, 'Button') && n.props.label === REMOVE_LABEL),
    );
    expect(native.remove).toHaveBeenCalledExactlyOnceWith(ID);
    expect(clear).not.toHaveBeenCalled();
    expect(onRemoved).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('says so when the remove fails, and stays on the page', async () => {
    native.remove.mockRejectedValue(new Error(KB_TOOL_REJECTION.io));
    const root = await mount(INSTALLED);
    await press(button(root, REMOVE_LABEL));
    await press(
      root
        .find((n) => isHost(n, 'Sheet'))
        .find((n) => isHost(n, 'Button') && n.props.label === REMOVE_LABEL),
    );
    expect(onRemoved).not.toHaveBeenCalled();
    expect(rendered()).toContain('Could not remove Practice recorder.');
  });

  it('deletes the data after removing when the box is ticked', async () => {
    list.mockResolvedValue([
      { key: 'take', value: '1', updatedAt: new Date(0) },
    ]);
    const root = await mount(INSTALLED);
    await press(button(root, REMOVE_LABEL));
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
    await press(button(root, DELETE_LABEL));
    expect(clear).not.toHaveBeenCalled();
    const sheet = root.find((n) => isHost(n, 'Sheet'));
    expect(sheet.props.title).toBe("Delete Practice recorder's data?");
    await press(
      sheet.find((n) => isHost(n, 'Button') && n.props.label === DELETE_LABEL),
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
    await press(button(root, DELETE_LABEL));
    const sheet = root.find((n) => isHost(n, 'Sheet'));
    await press(
      sheet.find((n) => isHost(n, 'Button') && n.props.label === CANCEL_LABEL),
    );
    expect(clear).not.toHaveBeenCalled();
    expect(root.findAll((n) => isHost(n, 'Sheet'))).toHaveLength(0);
  });
});

describe('removing a tool another installed tool needs', () => {
  const TRAINER = catalogueTool('intonation', {
    name: 'Intonation trainer',
    installedVersion: '1.0.0',
    installedManifest: installedManifest({
      name: 'Intonation trainer',
      requires: [ID],
    }),
  });

  it('warns and asks to remove anyway before native remove runs', async () => {
    const root = await mount(INSTALLED, [TRAINER]);
    await press(button(root, REMOVE_LABEL));
    const sheet = root.find((n) => isHost(n, 'Sheet'));
    expect(
      sheet
        .findByProps({ emphasis: 'warning' })
        .findAll((n) => typeof n.props.children === 'string')
        .map((n) => n.props.children as string),
    ).toContain(
      'Intonation trainer needs Practice recorder. It won’t open until Practice recorder is back.',
    );
    expect(native.remove).not.toHaveBeenCalled();
    await press(
      sheet.find((n) => isHost(n, 'Button') && n.props.label === REMOVE_ANYWAY),
    );
    expect(native.remove).toHaveBeenCalledExactlyOnceWith(ID);
    expect(onRemoved).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('never calls native remove when cancelled', async () => {
    const root = await mount(INSTALLED, [TRAINER]);
    await press(button(root, REMOVE_LABEL));
    await press(
      root
        .find((n) => isHost(n, 'Sheet'))
        .find((n) => isHost(n, 'Button') && n.props.label === CANCEL_LABEL),
    );
    expect(native.remove).not.toHaveBeenCalled();
  });
});

describe('removing with a dependent present, extra cases', () => {
  const REQUIRING = { requires: [ID] };

  it('removes the tool then deletes its data when the box is ticked', async () => {
    list.mockResolvedValue([
      { key: 'take', value: '1', updatedAt: new Date(0) },
    ]);
    const trainer = catalogueTool('intonation', {
      name: 'Intonation trainer',
      installedVersion: '1.0.0',
      installedManifest: installedManifest(REQUIRING),
    });
    const root = await mount(INSTALLED, [trainer]);
    await press(button(root, REMOVE_LABEL));
    await act(async () => {
      (
        root.find((n) => isHost(n, 'EditCheckRow')).props.onToggle as () => void
      )();
      await Promise.resolve();
    });
    await press(button(root, REMOVE_AND_DELETE));
    expect(native.remove).toHaveBeenCalledExactlyOnceWith(ID);
    expect(clear).toHaveBeenCalledOnce();
  });

  it('shows no warning and the normal Remove for a requirer that is not installed', async () => {
    const listed = catalogueTool('intonation', {
      name: 'Intonation trainer',
      requires: [ID],
    });
    const root = await mount(INSTALLED, [listed]);
    await press(button(root, REMOVE_LABEL));
    const sheet = root.find((n) => isHost(n, 'Sheet'));
    expect(sheet.findAllByProps({ emphasis: 'warning' })).toHaveLength(0);
    expect(
      sheet.findAll(
        (n) => isHost(n, 'Button') && n.props.label === REMOVE_LABEL,
      ),
    ).toHaveLength(1);
  });
});

describe('a tool with a Home tile on the tool page', () => {
  const WITH_TILE: ToolCatalogueTool = {
    ...INSTALLED,
    installedManifest: installedManifest(),
  };
  const NO_TILE: ToolCatalogueTool = {
    ...INSTALLED,
    installedManifest: installedManifest({ homeTile: null }),
  };

  afterEach(() => {
    getToolBreakerStore().setState({ stopped: [], diedLoading: [] });
  });

  it('says where the tile went and opens the tool from Open now (4c)', async () => {
    const root = await mount(WITH_TILE);
    emit(STAGE.installed);
    expect(rendered()).toContain(
      'Practice recorder is on Home, after your other tiles. Move it with Edit on Home.',
    );
    await press(button(root, OPEN_NOW));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('/t/recorder');
  });

  it('offers no Open now for a tool with no Home tile', async () => {
    const root = await mount(NO_TILE);
    emit(STAGE.installed);
    expect(hasButton(root, OPEN_NOW)).toBe(false);
  });

  it('says the tile leaves Home when removing it (6b)', async () => {
    const root = await mount(WITH_TILE);
    await press(button(root, REMOVE_LABEL));
    expect(rendered()).toContain(removeBody(0, false, true));
  });

  it('shows a tool the breaker stopped as off, and switching it on clears the stop', async () => {
    getToolBreakerStore().setState({ stopped: [ID] });
    const root = await mount(WITH_TILE);
    const onRow = () => root.find((n) => isHost(n, 'EditSwitchRow'));
    expect(onRow().props.value).toBe(false);

    act(() => {
      (onRow().props.onValueChange as (on: boolean) => void)(true);
    });

    expect(getToolBreakerStore().getState().stopped).not.toContain(ID);
    expect(onRow().props.value).toBe(true);
  });
});
