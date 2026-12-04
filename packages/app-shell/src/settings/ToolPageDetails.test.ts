import { REMOVE_LABEL } from '@kitbag/core-design';
import {
  KB_TOOL_LIFECYCLE,
  KB_TOOL_REJECTION,
  type ToolCatalogueTool,
} from '@kitbag/core-native';
import { describe, expect, it } from 'vitest';

import { installedManifest } from './catalogueTool.test-helper.ts';
import {
  badges,
  BROKEN,
  hasButton,
  infoRows,
  INSTALLED,
  isHost,
  mount,
  rowLabels,
  rowValue,
  TOOL,
} from './toolPage.test-helper.ts';
import {
  ADDS_LABEL,
  ADDS_TO_METRONOME,
  DOWNLOAD_SIZE_LABEL,
  HOME_TILE_ENTRY,
  HOME_TILE_ENTRY_DETAIL,
  INSTALLED_BADGE,
  METRONOME_ENTRY,
  METRONOME_ENTRY_DETAIL,
  MICROPHONE,
  NO_PERMISSIONS,
  NO_PERMISSIONS_DETAIL,
  PERMISSION_ASKED,
  PERMISSIONS_LABEL,
  reinstallLabel,
  SIZE_ON_PHONE_LABEL,
  TOOL_SIZE_LABEL,
} from './toolPageText.ts';
import {
  NEEDS_UPDATE,
  PAUSED_BY_KITBAG,
  STOPPED,
  WITHDRAWN,
} from './toolsText.ts';

const UNKNOWN_PERMISSION = 'bluetooth';

describe('what the tool page says about the tool', () => {
  it('gives the download size as the size on the phone before install, since tools stay zipped (3a)', async () => {
    const root = await mount({ ...TOOL, unpackedBytes: 4_100_000 });
    expect(rowValue(root, SIZE_ON_PHONE_LABEL)).toBe('1.6 MB');
  });

  it('gives an installed tool its measured size, not what its manifest unpacks to (6a)', async () => {
    const root = await mount({
      ...INSTALLED,
      unpackedBytes: 9_000_000,
      installedManifest: installedManifest({ unpackedBytes: 4_400_000 }),
    });
    expect(rowValue(root, TOOL_SIZE_LABEL)).toBe('4.1 MB');
    expect(rowLabels(root)).not.toContain(SIZE_ON_PHONE_LABEL);
  });

  it('keeps the download size but gives no size on the phone for a listed broken install (8b)', async () => {
    const root = await mount(BROKEN);
    expect(rowValue(root, DOWNLOAD_SIZE_LABEL)).toBe('1.6 MB');
    expect(rowLabels(root)).not.toContain(SIZE_ON_PHONE_LABEL);
  });

  it('shows no size on the phone for a tool the index does not list', async () => {
    const root = await mount({ ...BROKEN, version: null, sizeBytes: 0 });
    expect(rowLabels(root)).not.toContain(SIZE_ON_PHONE_LABEL);
  });

  it('lists the permissions the index names (3a)', async () => {
    const root = await mount({ ...TOOL, capabilities: ['mic'] });
    expect(rowLabels(root)).toContain(PERMISSIONS_LABEL);
    expect(infoRows(root)).toEqual([[MICROPHONE, PERMISSION_ASKED]]);
  });

  it('says a tool uses no permissions (3b)', async () => {
    const root = await mount(TOOL);
    expect(infoRows(root)).toEqual([[NO_PERMISSIONS, NO_PERMISSIONS_DETAIL]]);
  });

  it("reads an installed tool's permissions from its manifest", async () => {
    const root = await mount({
      ...INSTALLED,
      capabilities: [],
      installedManifest: installedManifest({ capabilities: ['mic'] }),
    });
    expect(infoRows(root)).toEqual([
      [MICROPHONE, PERMISSION_ASKED],
      [HOME_TILE_ENTRY, HOME_TILE_ENTRY_DETAIL],
    ]);
  });

  it('names a listed permission this Kitbag does not know instead of saying it uses none', async () => {
    const root = await mount({ ...TOOL, capabilities: [UNKNOWN_PERMISSION] });
    expect(infoRows(root)).toEqual([[UNKNOWN_PERMISSION, undefined]]);
  });

  it('shows each permission once, and a raw name apart from a known one with the same title', async () => {
    const root = await mount({
      ...TOOL,
      capabilities: ['mic', 'mic', MICROPHONE],
    });
    expect(infoRows(root)).toEqual([
      [MICROPHONE, PERMISSION_ASKED],
      [MICROPHONE, undefined],
    ]);
  });

  it('says nothing about permissions it has no source for', async () => {
    const root = await mount({ ...BROKEN, version: null, sizeBytes: 0 });
    expect(rowLabels(root)).not.toContain(PERMISSIONS_LABEL);
  });

  it('marks a metronome extra and says what it adds (3b)', async () => {
    const root = await mount({
      ...INSTALLED,
      installedManifest: installedManifest({ homeTile: null }),
    });
    expect(badges(root)).toContain(ADDS_TO_METRONOME);
    expect(rowLabels(root)).toContain(ADDS_LABEL);
    expect(infoRows(root)).toContainEqual([
      METRONOME_ENTRY,
      METRONOME_ENTRY_DETAIL,
    ]);
  });

  it('says a tool with a Home tile adds one, after the other tiles (3a)', async () => {
    const root = await mount({
      ...INSTALLED,
      installedManifest: installedManifest(),
    });
    expect(badges(root)).not.toContain(ADDS_TO_METRONOME);
    expect(rowLabels(root)).toContain(ADDS_LABEL);
    expect(infoRows(root)).toContainEqual([
      HOME_TILE_ENTRY,
      HOME_TILE_ENTRY_DETAIL,
    ]);
  });
});

describe('what a tool that is not installed adds', () => {
  it('says it adds a Home tile when the index says so (3a)', async () => {
    const root = await mount({ ...TOOL, hasHomeTile: true });
    expect(rowLabels(root)).toContain(ADDS_LABEL);
    expect(infoRows(root)).toContainEqual([
      HOME_TILE_ENTRY,
      HOME_TILE_ENTRY_DETAIL,
    ]);
  });

  it('says nothing it adds when the index says it brings no tile', async () => {
    const root = await mount({ ...TOOL, hasHomeTile: false });
    expect(rowLabels(root)).not.toContain(ADDS_LABEL);
  });

  it('says nothing it adds when the index predates the field', async () => {
    const root = await mount(TOOL);
    expect(rowLabels(root)).not.toContain(ADDS_LABEL);
  });
});

describe('an install that no longer fits this Kitbag', () => {
  const INCOMPATIBLE: ToolCatalogueTool = {
    ...TOOL,
    name: null,
    installedVersion: '0.8.0',
    installedProblem: KB_TOOL_REJECTION.incompatible,
    lifecycle: KB_TOOL_LIFECYCLE.needsUpdate,
    installedManifest: installedManifest({ name: 'Recorder (old)' }),
  };

  it('is named from its manifest and says it needs an update', async () => {
    const root = await mount(INCOMPATIBLE);
    expect(root.find((n) => isHost(n, 'SettingsFrame')).props.title).toBe(
      'Recorder (old)',
    );
    expect(badges(root)).toEqual([NEEDS_UPDATE, '0.8.0']);
  });

  it('offers Reinstall and Remove', async () => {
    const root = await mount(INCOMPATIBLE);
    expect(hasButton(root, 'Reinstall · 1.6 MB')).toBe(true);
    expect(hasButton(root, REMOVE_LABEL)).toBe(true);
    expect(rowLabels(root)).not.toContain(TOOL_SIZE_LABEL);
  });

  it('shows its download size but no size on the phone while it is listed (8b)', async () => {
    const root = await mount(INCOMPATIBLE);
    expect(rowValue(root, DOWNLOAD_SIZE_LABEL)).toBe('1.6 MB');
    expect(rowLabels(root)).not.toContain(SIZE_ON_PHONE_LABEL);
  });
});

describe('a tool Kitbag will not load', () => {
  const DOWNLOADED: ToolCatalogueTool = {
    ...INSTALLED,
    installedManifest: installedManifest(),
  };

  it('says it is paused, keeps its size on the phone and offers only Remove', async () => {
    const root = await mount({
      ...DOWNLOADED,
      lifecycle: KB_TOOL_LIFECYCLE.pausedByKitbag,
    });
    expect(badges(root)).toEqual([PAUSED_BY_KITBAG, '0.9.0']);
    expect(rowValue(root, SIZE_ON_PHONE_LABEL)).toBe('4.1 MB');
    expect(hasButton(root, REMOVE_LABEL)).toBe(true);
    expect(hasButton(root, reinstallLabel(TOOL.sizeBytes))).toBe(false);
  });

  it('says it was withdrawn and offers its replacement', async () => {
    const root = await mount({
      ...DOWNLOADED,
      lifecycle: KB_TOOL_LIFECYCLE.withdrawn,
      replacementAvailable: true,
    });
    expect(badges(root)).toEqual([WITHDRAWN, '0.9.0']);
    expect(hasButton(root, reinstallLabel(TOOL.sizeBytes))).toBe(true);
  });

  it('says it is stopped beside its version', async () => {
    const root = await mount({
      ...DOWNLOADED,
      lifecycle: KB_TOOL_LIFECYCLE.stopped,
    });
    expect(badges(root)).toEqual([STOPPED, '0.9.0']);
    expect(hasButton(root, REMOVE_LABEL)).toBe(true);
    expect(root.findAll((n) => isHost(n, 'EditSwitchRow'))).toHaveLength(1);
  });

  it('still says installed while withdrawn with no replacement, since it runs', async () => {
    const root = await mount({
      ...DOWNLOADED,
      lifecycle: KB_TOOL_LIFECYCLE.withdrawn,
      replacementAvailable: false,
    });
    expect(badges(root)).toContain(INSTALLED_BADGE);
  });
});
