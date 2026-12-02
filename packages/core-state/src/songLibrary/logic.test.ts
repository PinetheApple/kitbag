import {
  TEMPO_CORRECTION,
  type LibraryRow,
  type LibrarySongRow,
} from '@kitbag/core-db';
import { describe, expect, it } from 'vitest';

import {
  analysisFailure,
  audioFormat,
  checkAudioFormat,
  filterRows,
  isStemArchive,
  songBadge,
  songRemovals,
  storedAudioFormat,
  summarize,
} from './logic.ts';
import { CODES as SHARED_CODES } from './store.test-helper.ts';

const created = new Date(0);

function song(
  id: number,
  title: string,
  fields: Partial<LibrarySongRow> = {},
): LibrarySongRow {
  return {
    kind: 'song',
    id,
    title,
    artist: 'Foo Fighters',
    durationSec: 250,
    bpm: null,
    tempoCorrection: TEMPO_CORRECTION.none,
    hasGrid: false,
    analysisStatus: 'pending',
    analysisError: null,
    inSetlist: false,
    createdAt: created,
    ...fields,
  };
}

const ROWS: readonly LibraryRow[] = [
  song(1, 'Everlong', {
    bpm: 158,
    hasGrid: true,
    analysisStatus: 'done',
    inSetlist: true,
  }),
  song(2, 'Take Five', { artist: 'Dave Brubeck' }),
  song(3, 'Drone', { analysisStatus: 'done' }),
  song(4, 'Broken', { analysisStatus: 'failed' }),
  song(5, 'Kept', { analysisStatus: 'failed', hasGrid: true, bpm: 90 }),
  {
    kind: 'stems',
    id: 1,
    title: 'Redbone',
    artist: null,
    stemCount: 6,
    durationSec: 326,
    bpm: null,
    key: null,
    scale: null,
    hasGrid: false,
    createdAt: created,
  },
];

const titles = (rows: readonly LibraryRow[]) => rows.map((row) => row.title);

describe('filterRows', () => {
  it.each([
    ['songs', ['Broken', 'Drone', 'Everlong', 'Kept', 'Take Five']],
    ['stems', ['Redbone']],
  ] as const)(
    'the %s view lists only its kind, in title order',
    (view, expected) => {
      expect(titles(filterRows(ROWS, '', view))).toEqual(expected);
    },
  );

  it('keeps analyzing and failed songs in title order', () => {
    const rows = [
      song(1, 'way maker', { analysisStatus: 'failed' }),
      song(2, 'Take Five', { analysisStatus: 'analyzing' }),
      song(3, 'Everlong', { analysisStatus: 'done', hasGrid: true }),
    ];
    expect(titles(filterRows(rows, '', 'songs'))).toEqual([
      'Everlong',
      'Take Five',
      'way maker',
    ]);
  });

  it('orders equal titles by id', () => {
    const rows = [song(9, 'Intro'), song(2, 'intro')];
    expect(filterRows(rows, '', 'songs').map((row) => row.id)).toEqual([2, 9]);
  });

  it('searches title and artist, ignoring case and outer spaces', () => {
    expect(titles(filterRows(ROWS, '  brubeck ', 'songs'))).toEqual([
      'Take Five',
    ]);
    expect(titles(filterRows(ROWS, 'RED', 'stems'))).toEqual(['Redbone']);
    expect(titles(filterRows(ROWS, 'foo', 'songs'))).toEqual([
      'Broken',
      'Drone',
      'Everlong',
      'Kept',
    ]);
  });

  it('never shows a stem song on the songs view, even when it matches', () => {
    expect(titles(filterRows(ROWS, 'red', 'songs'))).toEqual([]);
  });
});

describe('songBadge', () => {
  it.each([
    ['pending', false, 'pending'],
    ['analyzing', false, 'analyzing'],
    ['done', true, 'grid'],
    ['done', false, 'noGrid'],
    ['failed', true, 'grid'],
    ['failed', false, 'failed'],
  ] as const)(
    'a %s song (grid %s) shows %s',
    (analysisStatus, hasGrid, expected) => {
      expect(songBadge(song(7, 'X', { analysisStatus, hasGrid }))).toBe(
        expected,
      );
    },
  );
});

describe('summarize', () => {
  it('counts single-file songs, finished analyses and stem songs apart', () => {
    expect(summarize(ROWS)).toEqual({
      songCount: 5,
      analyzedCount: 3,
      stemSongCount: 1,
    });
  });
});

describe('import helpers', () => {
  it('recognises a stem archive by mime type or name', () => {
    expect(isStemArchive({ name: 'a.stemdeck.zip', mimeType: '' })).toBe(true);
    expect(
      isStemArchive({ name: 'a', mimeType: 'application/x-zip-compressed' }),
    ).toBe(true);
    expect(isStemArchive({ name: 'a.mp3', mimeType: 'audio/mpeg' })).toBe(
      false,
    );
  });

  it.each([
    ['Everlong.MP3', 'audio/mpeg'],
    ['take.wav', ''],
    ['take.flac', 'application/octet-stream'],
    ['take.AIF', ''],
    ['take.aifc', 'audio/x-aifc'],
    ['take.w64', 'application/octet-stream'],
    ['take.rf64', ''],
    ['Track 01', 'audio/x-aiff'],
    ['Track 01', 'audio/flac'],
    ['Track 01. Intro', 'audio/mpeg'],
    ['take.mp3', 'application/octet-stream'],
    ['Mr.Brightside', 'audio/mpeg'],
    ['Live Vol.2', 'audio/wav'],
    ['song.final', 'audio/flac'],
    ['Take.v3', 'audio/x-aiff'],
    ['a.MP3 ', ''],
    ['Track 01', 'audio/MPEG; charset=binary'],
  ] as const)('admits %s (%s), which the core can open', (name, mimeType) => {
    expect(checkAudioFormat({ name, mimeType }, SHARED_CODES, '')).toEqual({
      supported: true,
    });
  });

  it.each([
    ['tone-noext', 'audio/mpeg', 'm4a'],
    ['Disguised.mp3', 'audio/mpeg', 'm4a'],
    ['Disguised.wav', 'audio/wav', 'ogg'],
    ['Disguised.flac', 'audio/flac', 'aac'],
  ] as const)(
    'refuses %s (%s) when its header says %j',
    (name, mimeType, header) => {
      expect(
        checkAudioFormat({ name, mimeType }, SHARED_CODES, header),
      ).toEqual({ supported: false, format: header });
    },
  );

  it.each([
    ['tone.opus', 'audio/ogg', 'ogg', 'opus'],
    ['Book.m4b', 'audio/mpeg', 'm4a', 'm4b'],
  ] as const)(
    'names %s (%s) by its unsupported extension over its %j header',
    (name, mimeType, header, format) => {
      expect(
        checkAudioFormat({ name, mimeType }, SHARED_CODES, header),
      ).toEqual({ supported: false, format });
    },
  );

  it.each([
    ['Everlong.m4a', 'audio/mp4', 'm4a'],
    ['Mislabelled.m4a', 'audio/mpeg', 'm4a'],
    ['x.m4a', 'audio/mpeg', 'm4a'],
    ['x.ogg', 'application/octet-stream', 'ogg'],
    ['x.tar.m4a', 'audio/mpeg', 'm4a'],
    ['song.final', 'application/octet-stream', ''],
    ['Everlong.AAC', 'audio/aac', 'aac'],
    ['Everlong.ogg', 'audio/ogg', 'ogg'],
    ['Everlong.opus', '', 'opus'],
    ['Everlong', 'audio/x-m4a', 'm4a'],
    ['Track 01. Intro', 'audio/ogg', 'ogg'],
    ['Track 01', 'audio/ogg; codecs=opus', 'ogg'],
    ['Track 01', 'audio/x-aac ; rate=44100', 'aac'],
    ['Everlong', 'application/octet-stream', ''],
    ['Everlong', '', ''],
  ] as const)('refuses %s (%s) and names it %j', (name, mimeType, format) => {
    expect(checkAudioFormat({ name, mimeType }, SHARED_CODES, '')).toEqual({
      supported: false,
      format,
    });
  });

  it.each([
    ['1234', '', { supported: false, unreadable: true }],
    ['Everlong.mp3', 'audio/mpeg', { supported: false, unreadable: true }],
    ['x.wma', '', { supported: false, format: 'wma' }],
  ] as const)(
    'reads %s (%j) that could not be opened by its extension first',
    (name, mimeType, check) => {
      expect(
        checkAudioFormat(
          { name, mimeType },
          SHARED_CODES,
          SHARED_CODES.sniffUnreadable,
        ),
      ).toEqual(check);
    },
  );

  it('reads the format from the stored file name', () => {
    expect(audioFormat('songs/abc/Everlong.MP3')).toBe('mp3');
    expect(audioFormat('songs/abc/.hidden')).toBe('');
    expect(audioFormat('songs/a.b/noext')).toBe('');
  });
});

const CODES = { ...SHARED_CODES, songsDir: 'tracks' };

describe('songRemovals', () => {
  const uuid = '0b8e2c6a-1f3d-4c5e-9a7b-2d4f6e8a0c1b';
  const dir = CODES.songsDir;

  it('removes an import’s own folder whole', () => {
    expect(
      songRemovals(
        {
          uuid,
          filePath: `${dir}/${uuid}/Everlong.mp3`,
          waveformPath: `${dir}/${uuid}/Everlong.kwav`,
        },
        dir,
      ),
    ).toEqual([{ kind: 'folder', name: uuid }]);
  });

  it('removes a file outside the folder on its own', () => {
    expect(
      songRemovals(
        {
          uuid,
          filePath: `${dir}/${uuid}/Everlong.mp3`,
          waveformPath: 'waveforms/Everlong.kwav',
        },
        dir,
      ),
    ).toEqual([
      { kind: 'folder', name: uuid },
      { kind: 'file', path: 'waveforms/Everlong.kwav' },
    ]);
  });

  it.each([
    ['another row’s folder', `${dir}/other-uuid/a.mp3`],
    ['a nested path', `${dir}/${uuid}/sub/a.mp3`],
    ['an older layout', 'music/a.mp3'],
    ['outside the songs directory', `songs/${uuid}/a.mp3`],
  ])('deletes only the files when the path is %s', (_case, filePath) => {
    expect(songRemovals({ uuid, filePath, waveformPath: null }, dir)).toEqual([
      { kind: 'file', path: filePath },
    ]);
  });

  it('never removes a folder named by an unsafe uuid', () => {
    expect(
      songRemovals(
        { uuid: '..', filePath: `${dir}/../a.mp3`, waveformPath: null },
        dir,
      ),
    ).toEqual([{ kind: 'file', path: `${dir}/../a.mp3` }]);
  });

  it('never removes a folder when the songs directory is unknown', () => {
    expect(
      songRemovals(
        { uuid, filePath: `${dir}/${uuid}/a.mp3`, waveformPath: null },
        null,
      ),
    ).toEqual([{ kind: 'file', path: `${dir}/${uuid}/a.mp3` }]);
  });
});

describe('analysisFailure', () => {
  const failed = (
    analysisError: string | null,
    format = 'mp3',
    hasGrid = false,
  ) =>
    song(1, 'X', { analysisStatus: 'failed', analysisError, format, hasGrid });
  const families = CODES.supportedAudioFamilies;

  it.each([
    ['missing-file', 'missingFile'],
    ['unsupported', 'damaged'],
    ['interrupted', 'interrupted'],
    ['internal', 'other'],
    ['something native did not promise', 'other'],
  ] as const)('reads %s on a supported format as %s', (error, kind) => {
    expect(analysisFailure(failed(error), CODES)).toEqual({
      kind,
      keptGrid: false,
    });
  });

  it.each(['unsupported', 'interrupted', 'internal'])(
    'names an unsupported format whatever the %s error',
    (error) => {
      expect(analysisFailure(failed(error, 'm4a'), CODES)).toEqual({
        kind: 'unsupported',
        keptGrid: false,
        format: 'm4a',
        supported: families,
      });
    },
  );

  it('reads a listed-nowhere format that would not decode as other', () => {
    expect(analysisFailure(failed('unsupported', 'final'), CODES)?.kind).toBe(
      'other',
    );
  });

  it.each([
    ['missing-file', null, 'missingFile'],
    ['missing-file', 'missing', 'missingFile'],
    ['missing-file', 'present', 'other'],
    ['missing-file', 'unavailable', 'unavailable'],
    ['unavailable', null, 'unavailable'],
    ['unavailable', 'present', 'other'],
    ['unavailable', 'missing', 'missingFile'],
    ['internal', 'unavailable', 'unavailable'],
    ['internal', 'present', 'other'],
  ] as const)(
    'reads a %s failure whose file is now %s as %s',
    (error, files, kind) => {
      expect(analysisFailure(failed(error), CODES, files)?.kind).toBe(kind);
    },
  );

  it('still reads a missing file in an unsupported format as missing', () => {
    expect(analysisFailure(failed('missing-file', 'ogg'), CODES)?.kind).toBe(
      'missingFile',
    );
  });

  it.each([
    ['wav', 'damaged'],
    ['flac', 'damaged'],
    ['ogg', 'unsupported'],
    ['aac', 'unsupported'],
    ['m4a', 'unsupported'],
    ['unknown', 'other'],
    ['', 'other'],
  ] as const)(
    'reads a Flutter-era %s row that would not decode as %s',
    (format, kind) => {
      expect(analysisFailure(failed('unsupported', format), CODES)?.kind).toBe(
        kind,
      );
    },
  );

  it('reads a song with no stored format as other', () => {
    const formatless = song(1, 'X', {
      analysisStatus: 'failed',
      analysisError: 'unsupported',
    });
    expect(analysisFailure(formatless, CODES)?.kind).toBe('other');
  });

  it('reads every failure as other without the native codes', () => {
    expect(analysisFailure(failed('missing-file', 'm4a'), null)?.kind).toBe(
      'other',
    );
  });

  it('reports a grid kept from before the failed re-analysis', () => {
    expect(analysisFailure(failed('internal', 'mp3', true), CODES)).toEqual({
      kind: 'other',
      keptGrid: true,
    });
  });

  it('is null for a song that did not fail', () => {
    expect(
      analysisFailure(song(1, 'X', { analysisStatus: 'done' }), CODES),
    ).toBeNull();
  });
});

describe('storedAudioFormat', () => {
  it.each([
    ['m4a', 'm4a'],
    ['M4A', 'm4a'],
    ['.ogg', 'ogg'],
    [' .FLAC ', 'flac'],
    ['audio/x-flac', 'flac'],
    ['audio/ogg; codecs=vorbis', 'ogg'],
    ['unknown', 'unknown'],
    ['', ''],
  ])('reads %j as %j', (stored, format) => {
    expect(storedAudioFormat(stored)).toBe(format);
  });

  it.each(['M4A', '.ogg', 'audio/aac', ' .Ogg'])(
    'still names %j as an unsupported format',
    (format) => {
      expect(
        analysisFailure(
          song(1, 'X', {
            analysisStatus: 'failed',
            analysisError: 'unsupported',
            format,
          }),
          CODES,
        )?.kind,
      ).toBe('unsupported');
    },
  );
});
