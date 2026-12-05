import { KB_TOOL_INSTALL_STAGE } from '@kitbag/core-native';
import { INSTALL_FAILURE, type ToolJob } from '@kitbag/core-state';
import { describe, expect, it } from 'vitest';

import {
  INSTALLED_CARD,
  NEED_STATE,
  type NeedLooks,
  type NeedRow,
  type NeedStatus,
  type PageCard,
} from './toolPageModel.ts';
import {
  builtForValue,
  cardText,
  dataValue,
  deleteDataBody,
  downloadingLabel,
  installLabel,
  installWithHint,
  needDetail,
  needTone,
  progressPercent,
  removeBody,
  unavailableHint,
  keptBody,
  keptCardBody,
  keptSongsBody,
  needsInstallingTitle,
} from './toolPageText.ts';

const NAME = 'Practice recorder';

const failureText = (card: PageCard, failed?: ToolJob) =>
  cardText(card, NAME, failed, false);

function job(fields: Partial<ToolJob>): ToolJob {
  return {
    stage: KB_TOOL_INSTALL_STAGE.failed,
    receivedBytes: 0,
    totalBytes: 0,
    failure: null,
    neededBytes: 0,
    freeBytes: 0,
    ...fields,
  };
}

import { formatBytesOf } from './bytes.ts';

describe('tool page values', () => {
  it('names the download size on Install', () => {
    expect(installLabel(1_600_000)).toBe('Install · 1.6 MB');
  });

  it('shares the unit across received and total bytes', () => {
    expect(formatBytesOf(900_000, 1_600_000)).toBe('0.9 of 1.6 MB');
    expect(formatBytesOf(400_000, 1_600_000)).toBe('0.4 of 1.6 MB');
    expect(formatBytesOf(900, 1_200)).toBe('0.9 of 1.2 KB');
  });

  it('turns bytes into a percent, or none while the size is unknown', () => {
    expect(progressPercent(job({ receivedBytes: 1, totalBytes: 4 }))).toBe(25);
    expect(progressPercent(job({ receivedBytes: 1 }))).toBeNull();
  });

  it('gives its data in bytes and items, or None yet', () => {
    expect(dataValue({ bytes: 38_000_000, items: 12 })).toBe(
      '38 MB · 12 items',
    );
    expect(dataValue({ bytes: 0, items: 0 })).toBe('None yet');
  });

  it('names the release the catalogue came with', () => {
    expect(builtForValue('0.31.0')).toBe('This Kitbag (0.31.0)');
  });
});

describe('status cards', () => {
  it('says where the tile of an installed tool went (4c)', () => {
    expect(cardText(INSTALLED_CARD, NAME, undefined, true)).toMatchObject({
      tone: 'success',
      title: 'Installed',
      body: 'Practice recorder is on Home, after your other tiles. Move it with Edit on Home.',
    });
  });

  it('says only that a tool with no Home tile is installed', () => {
    expect(cardText(INSTALLED_CARD, NAME, undefined, false).body).toBe(
      'Practice recorder is installed.',
    );
  });

  it('says a failed check deleted the file (4e)', () => {
    expect(failureText(INSTALL_FAILURE.check)).toMatchObject({
      tone: 'danger',
      icon: 'certificateChanged',
      title: 'Not installed: the check failed',
    });
  });

  it('says where a download stopped (4f)', () => {
    const stopped = job({ receivedBytes: 900_000, totalBytes: 1_600_000 });
    expect(failureText(INSTALL_FAILURE.download, stopped).body).toBe(
      'The connection dropped at 0.9 of 1.6 MB. Nothing was installed.',
    );
  });

  it('gives the room needed and the room free (4g)', () => {
    const full = job({ neededBytes: 4_100_000, freeBytes: 2_300_000 });
    expect(failureText(INSTALL_FAILURE.noSpace, full).body).toBe(
      'Practice recorder needs 4.1 MB to install. This phone has 2.3 MB free. Free up space on the phone, then try again.',
    );
  });

  it('says installed tools still work when offline (7a)', () => {
    expect(failureText(INSTALL_FAILURE.offline)).toMatchObject({
      tone: 'warning',
      icon: 'wifiOff',
      title: 'No connection',
    });
  });
});

describe('remove text', () => {
  it('says the tile leaves Home and the data stays by default (6b)', () => {
    expect(removeBody(12, false, true)).toBe(
      'It is removed from this phone and its tile leaves Home. Your 12 items stay, so installing it again brings them back.',
    );
  });

  it('says the tile leaves Home and the data goes when the box is ticked (6c)', () => {
    expect(removeBody(12, true, true)).toBe(
      'It is removed from this phone, its tile leaves Home, and its 12 items are deleted.',
    );
  });

  it('says the tile leaves Home for a tool with no data', () => {
    expect(removeBody(0, false, true)).toBe(
      'It is removed from this phone and its tile leaves Home.',
    );
  });

  it('says nothing about a tile a tool never had', () => {
    expect(removeBody(12, false, false)).toBe(
      'It is removed from this phone. Your 12 items stay, so installing it again brings them back.',
    );
    expect(removeBody(12, true, false)).toBe(
      'It is removed from this phone and its 12 items are deleted.',
    );
  });

  it('says nothing about data a tool never had', () => {
    expect(removeBody(0, false, false)).toBe('It is removed from this phone.');
  });
});

describe('delete data confirm', () => {
  it('names what goes and says it cannot be undone', () => {
    expect(deleteDataBody({ bytes: 38_000_000, items: 12 })).toBe(
      'Its 12 items (38 MB) are removed from this phone. This cannot be undone.',
    );
  });
});

function need(
  looks: Partial<NeedLooks & { readonly toolId: string }> = {},
  status: NeedStatus = { state: NEED_STATE.missing },
): NeedRow {
  return {
    toolId: 'drone',
    name: 'Drone',
    icon: 'sound',
    sizeBytes: 1_100_000,
    hasTile: true,
    ...looks,
    ...status,
  };
}

const TRAINER = 'Intonation trainer';
const RECORDER = need({
  toolId: 'recorder',
  name: 'Practice recorder',
  sizeBytes: 1_600_000,
});

describe('needs text', () => {
  it('says a missing requirement comes with the tool, and its size (3c)', () => {
    expect(needDetail(need())).toBe(
      'Not on this phone · installed with it · 1.1 MB',
    );
  });

  it('counts the tools Install brings (3c, C4)', () => {
    expect(installLabel(2_300_000, 2)).toBe('Install both · 2.3 MB');
    expect(installLabel(4_100_000, 3)).toBe('Install all 3 · 4.1 MB');
  });

  it('names the Home tile and the later removal (3c)', () => {
    expect(installWithHint(TRAINER, [need()])).toBe(
      'Drone gets its own Home tile. Removing Drone later also asks about Intonation trainer.',
    );
  });

  it('drops the tile clause for a requirement with no Home tile', () => {
    expect(installWithHint(TRAINER, [need({ hasTile: false })])).toBe(
      'Removing Drone later also asks about Intonation trainer.',
    );
  });

  it('names both requirements and either one in the hint (C4)', () => {
    expect(installWithHint('Ear trainer', [need(), RECORDER])).toBe(
      'Drone and Practice recorder each get their own Home tile. Removing either later also asks about Ear trainer.',
    );
  });

  it('shows the requirement download progress (C1)', () => {
    const running = job({
      stage: KB_TOOL_INSTALL_STAGE.downloading,
      receivedBytes: 440_000,
      totalBytes: 1_100_000,
    });
    const drone = need({}, { state: NEED_STATE.running, job: running });
    expect(needDetail(drone)).toBe('Downloading · 0.4 of 1.1 MB');
    expect(downloadingLabel(drone, running)).toBe('Downloading Drone · 40%');
    expect(downloadingLabel(null, running)).toBe('Downloading');
    expect(downloadingLabel(drone, undefined)).toBe('Downloading');
  });

  it('says an installed requirement is on this phone (C2)', () => {
    expect(needDetail(need({}, { state: NEED_STATE.onPhone }))).toBe(
      'On this phone',
    );
  });

  it('says a requirement is not available, and why Install is off (C3)', () => {
    const unavailable = need({}, { state: NEED_STATE.unavailable });
    expect(needDetail(unavailable)).toBe('Not available');
    expect(needTone(unavailable)).toBe('warning');
    expect(needTone(need())).toBeUndefined();
    expect(unavailableHint(TRAINER, ['Drone'])).toBe(
      'Intonation trainer needs Drone, which isn’t available for this Kitbag.',
    );
  });
});

describe('the page of a tool the user had', () => {
  it('says the tool needs installing and its data is kept', () => {
    expect(needsInstallingTitle('Ear trainer')).toBe(
      'Ear trainer needs installing',
    );
    expect(keptBody('Ear trainer', 3)).toBe(
      'Your 3 items are kept. Install Ear trainer to open them again.',
    );
    expect(keptBody('Ear trainer', 1)).toBe(
      'Your 1 item is kept. Install Ear trainer to open it again.',
    );
  });

  it('counts kept songs and says their setlist places stay', () => {
    expect(keptSongsBody('Stem songs', 'stems', 6)).toBe(
      'Your 6 stem songs and their setlist places are kept. Install Stem songs to open them again.',
    );
    expect(keptSongsBody('Songs', 'song', 34)).toBe(
      'Your 34 songs, their beat grids and setlist places are kept. Install Songs to open them again.',
    );
    expect(keptSongsBody('Stem songs', 'stems', 1)).toBe(
      'Your 1 stem song and its setlist places are kept. Install Stem songs to open it again.',
    );
    expect(keptSongsBody('Songs', 'song', 1)).toBe(
      'Your 1 song, its beat grid and setlist places are kept. Install Songs to open it again.',
    );
  });

  it('counts songs only for a player tool that still has some', () => {
    expect(keptCardBody('Stem songs', 3, { kind: 'stems', count: 6 })).toBe(
      keptSongsBody('Stem songs', 'stems', 6),
    );
    expect(keptCardBody('Stem songs', 3, { kind: 'stems', count: 0 })).toBe(
      keptBody('Stem songs', 3),
    );
    expect(keptCardBody('Ear trainer', 3, null)).toBe(
      keptBody('Ear trainer', 3),
    );
  });
});
