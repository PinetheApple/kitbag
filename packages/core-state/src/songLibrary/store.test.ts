import { GRID_METER } from '@kitbag/core-db';
import { createSetlistRepository } from '@kitbag/core-db/src/setlist-repository';
import { createSongPresetRepository } from '@kitbag/core-db/src/song-preset-repository';
import type { ImportedAudio } from '@kitbag/core-native';
import { describe, expect, it, vi } from 'vitest';

import { analysisFailure, summarize } from './logic.ts';
import {
  badges,
  CODES,
  fakeFiles,
  importOne,
  MP3,
  result,
  settle,
  setup,
  SONG_PATH,
} from './store.test-helper.ts';

describe('song library store', () => {
  it('shows an import analyzing at once, then its grid when native reports', async () => {
    const { store, files, emit } = setup();
    await store.getState().start();
    await importOne(store);
    expect(files.importAudio).toHaveBeenCalledWith(MP3.uri, 'songs/f1');
    expect(files.enqueueAnalysis).toHaveBeenCalledWith(
      SONG_PATH,
      'songs/f1',
      false,
    );
    expect(badges(store)).toEqual([['Everlong', 'analyzing']]);
    emit(result());
    await settle();
    expect(badges(store)).toEqual([['Everlong', 'grid']]);
    expect(store.getState().rows[0]).toMatchObject({ bpm: 158 });
    expect(files.acknowledgeAnalysis).toHaveBeenCalledWith(SONG_PATH);
  });

  it('lists the length the analysis measured', async () => {
    const { store } = setup();
    await importOne(store);
    await store.getState().receiveAnalysis(result({ durationSec: 287.4 }));
    expect(store.getState().rows[0]).toMatchObject({ durationSec: 287.4 });
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'keeps the listed length when the analysed length is %s',
    async (durationSec) => {
      const { store } = setup();
      const row = await importOne(store);
      await store.getState().receiveAnalysis(result({ durationSec }));
      expect(store.getState().rows[0]).toMatchObject({
        durationSec: row.durationSec,
      });
    },
  );

  it('applies the same result from the event and from the stored list once', async () => {
    const { store, records } = setup();
    await importOne(store);
    await store.getState().receiveAnalysis(result());
    const once = await records.list();
    await store.getState().receiveAnalysis(result());
    expect(await records.list()).toEqual(once);
  });

  it('lands on no grid, not failure, when analysis finds no beats', async () => {
    const { store } = setup();
    await importOne(store);
    await store
      .getState()
      .receiveAnalysis(
        result({ bpm: 0, beats: [], downbeats: [], waveformRelativePath: '' }),
      );
    expect(badges(store)).toEqual([['Everlong', 'noGrid']]);
    expect(store.getState().rows[0]).toMatchObject({ bpm: null });
  });

  it('shows a failure with its reason, and re-analyzing replaces the job', async () => {
    const { store, files } = setup();
    const row = await importOne(store);
    await store
      .getState()
      .receiveAnalysis(result({ ok: false, error: 'internal' }));
    expect(badges(store)).toEqual([['Everlong', 'failed']]);
    expect(store.getState().rows[0]).toMatchObject({
      analysisError: 'internal',
    });
    await store.getState().reanalyze(row.id);
    expect(badges(store)).toEqual([['Everlong', 'analyzing']]);
    expect(files.enqueueAnalysis).toHaveBeenLastCalledWith(
      SONG_PATH,
      'songs/f1',
      true,
    );
  });

  it('keeps showing and counting the previous grid when a re-analysis fails', async () => {
    const { store } = setup();
    const row = await importOne(store);
    await store.getState().receiveAnalysis(result());
    await store.getState().reanalyze(row.id);
    await store
      .getState()
      .receiveAnalysis(result({ ok: false, error: 'unsupported' }));
    const [song] = store.getState().rows;
    if (song?.kind !== 'song') throw new Error('no song');
    expect(song).toMatchObject({ bpm: 158, hasGrid: true });
    expect(badges(store)).toEqual([['Everlong', 'grid']]);
    expect(analysisFailure(song, store.getState().codes)).toEqual({
      kind: 'damaged',
      keptGrid: true,
    });
    expect(summarize(store.getState().rows).analyzedCount).toBe(1);
  });

  it('on start stores results that finished while away, then re-enqueues the rest', async () => {
    const fake = fakeFiles();
    const { store, records, files } = setup(fake);
    await records.insertSong({
      uuid: 'f1',
      title: 'Finished',
      artist: '',
      filePath: SONG_PATH,
      durationSec: 1,
      format: 'mp3',
    });
    await records.insertSong({
      uuid: 'f2',
      title: 'Unfinished',
      artist: '',
      filePath: 'songs/f2/Unfinished.mp3',
      durationSec: 1,
      format: 'mp3',
    });
    fake.stored.push(result());
    const unsubscribe = await store.getState().start();
    expect(files.enqueueAnalysis.mock.calls).toEqual([
      ['songs/f2/Unfinished.mp3', 'songs/f2', false],
    ]);
    expect(badges(store)).toEqual([
      ['Unfinished', 'analyzing'],
      ['Finished', 'grid'],
    ]);
    unsubscribe();
    expect(fake.listeners.size).toBe(0);
  });

  it('acknowledges a result for a deleted song and removes its new waveform', async () => {
    const { store, files } = setup();
    await store.getState().receiveAnalysis(result());
    expect(files.acknowledgeAnalysis).toHaveBeenCalledWith(SONG_PATH);
    expect(files.deleteLibraryFile.mock.calls).toEqual([
      ['songs/f1/Everlong.kwav'],
    ]);
  });

  it('does not acknowledge a result it could not store', async () => {
    const { store, files, records } = setup();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(records, 'applyAnalysis').mockRejectedValue(new Error('db'));
    await store.getState().receiveAnalysis(result());
    expect(files.acknowledgeAnalysis).not.toHaveBeenCalled();
  });

  it('does nothing when the picker is cancelled', async () => {
    const { store, files } = setup(
      fakeFiles({ pickDocuments: vi.fn(() => Promise.resolve([])) }),
    );
    await store.getState().importSong();
    expect(files.importAudio).not.toHaveBeenCalled();
    expect(store.getState().notice).toBeNull();
  });

  it('reports a failed import and keeps the library unchanged', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { store, files } = setup(
      fakeFiles({
        importAudio: vi.fn(() => Promise.reject(new Error('E_IMPORT_FAILED'))),
      }),
    );
    await store.getState().importSong();
    expect(store.getState().notice).toEqual({
      kind: 'copyFailed',
      name: 'Everlong.mp3',
    });
    expect(store.getState().importing).toEqual([]);
    expect(store.getState().rows).toEqual([]);
    expect(files.enqueueAnalysis).not.toHaveBeenCalled();
  });

  it('refuses a format the core cannot open before copying, naming it', async () => {
    const { store, files } = setup(
      fakeFiles({
        pickDocuments: vi.fn(() =>
          Promise.resolve([
            {
              uri: 'content://voice-memo',
              name: 'Voice memo.m4a',
              mimeType: 'audio/mp4',
            },
          ]),
        ),
      }),
    );
    await store.getState().importSong();
    expect(files.importAudio).not.toHaveBeenCalled();
    expect(store.getState().notice).toEqual({
      kind: 'formatRefused',
      name: 'Voice memo.m4a',
      format: 'm4a',
      supported: CODES.supportedAudioFamilies,
    });
    expect(store.getState().importing).toEqual([]);
    expect(store.getState().rows).toEqual([]);
  });

  it('imports a damaged file in a supported format and lets analysis fail it', async () => {
    const { store, files } = setup();
    await importOne(store);
    expect(files.importAudio).toHaveBeenCalledOnce();
    expect(store.getState().notice).toBeNull();
    await store
      .getState()
      .receiveAnalysis(result({ ok: false, error: 'unsupported' }));
    expect(badges(store)).toEqual([['Everlong', 'failed']]);
  });

  it('refuses an M4A that Android labels as MP3, by its extension', async () => {
    const { store, files } = setup(
      fakeFiles({
        pickDocuments: vi.fn(() =>
          Promise.resolve([
            {
              uri: 'content://mislabelled',
              name: 'Mislabelled.m4a',
              mimeType: 'audio/mpeg',
            },
          ]),
        ),
      }),
    );
    await store.getState().importSong();
    expect(files.importAudio).not.toHaveBeenCalled();
    expect(store.getState().notice).toMatchObject({
      kind: 'formatRefused',
      format: 'm4a',
    });
  });

  it('refuses an extensionless M4A labelled as MP3, by its header', async () => {
    let importingWhileSniffed: readonly string[] = [];
    const { store, files } = setup(
      fakeFiles({
        pickDocuments: vi.fn(() =>
          Promise.resolve([
            {
              uri: 'content://tone-noext',
              name: 'tone-noext',
              mimeType: 'audio/mpeg',
            },
          ]),
        ),
        sniffUnsupportedFormat: vi.fn(() => {
          importingWhileSniffed = store.getState().importing;
          return Promise.resolve('m4a');
        }),
      }),
    );
    await store.getState().importSong();
    expect(files.sniffUnsupportedFormat).toHaveBeenCalledWith(
      'content://tone-noext',
    );
    expect(importingWhileSniffed).toEqual(['tone-noext']);
    expect(files.importAudio).not.toHaveBeenCalled();
    expect(store.getState().notice).toEqual({
      kind: 'formatRefused',
      name: 'tone-noext',
      format: 'm4a',
      supported: CODES.supportedAudioFamilies,
    });
  });

  it.each([
    ['1234', CODES.sniffUnreadable, { kind: 'openFailed', name: '1234' }],
    [
      '1234',
      'm4a',
      {
        kind: 'formatRefused',
        name: '1234',
        format: 'm4a',
        supported: CODES.supportedAudioFamilies,
      },
    ],
    [
      'x.wma',
      CODES.sniffUnreadable,
      {
        kind: 'formatRefused',
        name: 'x.wma',
        format: 'wma',
        supported: CODES.supportedAudioFamilies,
      },
    ],
  ])(
    'tells %s it could not open from a format it refuses (sniff %s)',
    async (name, sniffed, notice) => {
      const { store, files } = setup(
        fakeFiles({
          pickDocuments: vi.fn(() =>
            Promise.resolve([
              { uri: 'content://media/1234', name, mimeType: '' },
            ]),
          ),
          sniffUnsupportedFormat: vi.fn(() => Promise.resolve(sniffed)),
        }),
      );
      await store.getState().importSong();
      expect(files.importAudio).not.toHaveBeenCalled();
      expect(store.getState().notice).toEqual(notice);
    },
  );

  it('copies the file when the header sniff rejects, leaving errors to the copy', async () => {
    const { store, files } = setup(
      fakeFiles({
        sniffUnsupportedFormat: vi.fn(() =>
          Promise.reject(new Error('module torn down')),
        ),
      }),
    );
    await store.getState().importSong();
    expect(files.importAudio).toHaveBeenCalledOnce();
    expect(store.getState().notice).toBeNull();
  });

  it('says a copied file could not be added when the database refuses it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { store, records, files } = setup();
    vi.spyOn(records, 'insertSong').mockRejectedValue(new Error('db'));
    await store.getState().importSong();
    expect(store.getState().notice).toEqual({
      kind: 'addFailed',
      name: 'Everlong.mp3',
    });
    expect(files.deleteSongFolder.mock.calls).toEqual([['f1']]);
    expect(files.enqueueAnalysis).not.toHaveBeenCalled();
  });

  it('refuses to import without the native library constants', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fake = fakeFiles();
    fake.files.constants.mockImplementation(() => {
      throw new Error('no native module');
    });
    const { store, files } = setup(fake);
    await store.getState().importSong();
    expect(files.importAudio).not.toHaveBeenCalled();
    expect(store.getState().notice).toMatchObject({ kind: 'copyFailed' });
  });

  it('tracks parallel imports separately', async () => {
    const gates: (() => void)[] = [];
    const { store } = setup(
      fakeFiles({
        importAudio: vi.fn(
          (_uri: string, dir: string) =>
            new Promise<ImportedAudio>((resolve) => {
              gates.push(() => {
                resolve({
                  relativePath: `${dir}/a.mp3`,
                  title: 'a',
                  artist: '',
                  durationSec: 1,
                });
              });
            }),
        ),
      }),
    );
    const first = store.getState().importSong();
    await vi.waitFor(() => {
      expect(gates).toHaveLength(1);
    });
    const second = store.getState().importSong();
    await vi.waitFor(() => {
      expect(gates).toHaveLength(2);
    });
    expect(store.getState().importing).toEqual([
      'Everlong.mp3',
      'Everlong.mp3',
    ]);
    gates[0]?.();
    await first;
    expect(store.getState().importing).toEqual(['Everlong.mp3']);
    gates[1]?.();
    await second;
    expect(store.getState().importing).toEqual([]);
  });

  it('deletes a song at once for Settings, with no Undo', async () => {
    const { store, files } = setup();
    const row = await importOne(store);
    await store.getState().deleteRow(row);
    expect(files.deleteSongFolder.mock.calls).toEqual([['f1']]);
    expect(store.getState().deletedSong).toBeNull();
  });

  it('deletes a song with Undo: cancels its job, then removes its own folder once Undo is gone', async () => {
    const { store, files } = setup();
    const row = await importOne(store);
    await store.getState().deleteRowWithUndo(row);
    expect(store.getState().rows).toEqual([]);
    expect(files.cancelAnalysis).toHaveBeenCalledWith(SONG_PATH);
    expect(files.deleteSongFolder).not.toHaveBeenCalled();
    await store.getState().dismissDeletedSong();
    expect(files.deleteSongFolder.mock.calls).toEqual([['f1']]);
    expect(files.deleteLibraryFile).not.toHaveBeenCalled();
    expect(store.getState().deletedSong).toBeNull();
  });

  it('Undo brings a deleted song back with its files and analysis', async () => {
    const { store, files } = setup();
    const row = await importOne(store);
    await store.getState().deleteRowWithUndo(row);
    expect(store.getState().deletedSong?.title).toBe(row.title);
    await store.getState().undoDeleteSong();
    expect(store.getState().rows).toEqual([row]);
    expect(store.getState().deletedSong).toBeNull();
    await store.getState().dismissDeletedSong();
    expect(files.deleteSongFolder).not.toHaveBeenCalled();
  });

  it('removes the folder of an earlier delete when another song is deleted', async () => {
    const { store, records, files } = setup();
    const first = await importOne(store);
    await records.insertSong({
      uuid: 'second',
      title: 'Second',
      artist: '',
      filePath: 'songs/f9/Second.mp3',
      durationSec: 1,
      format: 'mp3',
    });
    await store.getState().refresh();
    await store.getState().deleteRowWithUndo(first);
    const second = store.getState().rows.find((r) => r.title === 'Second');
    if (second === undefined) throw new Error('no second row');
    await store.getState().deleteRowWithUndo(second);
    expect(files.deleteSongFolder.mock.calls).toEqual([['f1']]);
    expect(store.getState().deletedSong?.title).toBe('Second');
  });

  it('deletes a restored row’s files one by one, never a folder it did not create', async () => {
    const { store, records, files } = setup();
    await records.insertSong({
      uuid: 'from-another-phone',
      title: 'Restored',
      artist: '',
      filePath: 'songs/f9/Restored.mp3',
      durationSec: 1,
      format: 'mp3',
    });
    await store.getState().refresh();
    const [row] = store.getState().rows;
    if (row === undefined) throw new Error('no row');
    await store.getState().deleteRow(row);
    expect(files.deleteSongFolder).not.toHaveBeenCalled();
    expect(files.deleteLibraryFile.mock.calls).toEqual([
      ['songs/f9/Restored.mp3'],
    ]);
  });

  it('marks a song in a setlist only through a preset in one', async () => {
    const { store, records, handle } = setup();
    const id = await records.insertSong({
      uuid: 'x',
      title: 'Listed',
      artist: '',
      filePath: 'songs/x/a.mp3',
      durationSec: 1,
      format: 'mp3',
    });
    const sets = createSetlistRepository(handle);
    const preset = await createSongPresetRepository(handle).create({
      name: 'Listed',
      bpm: 120,
      beatsPerBar: 4,
      subdivision: 1,
      accents: new Uint8Array([2, 1, 1, 1]),
      polyEnabled: false,
      polyBeats: 0,
      sound: 0,
      librarySongId: id,
    });
    const setlist = await sets.create('Gig');
    await sets.add(setlist.id, preset.id);
    await store.getState().refresh();
    expect(store.getState().rows[0]).toMatchObject({ inSetlist: true });
  });

  it('lists a corrected song length once it is stored', async () => {
    const { store } = setup();
    const row = await importOne(store);
    await store.getState().correctDuration(row.id, 287.4);
    expect(store.getState().rows[0]).toMatchObject({ durationSec: 287.4 });
  });

  it('keeps the listed length when the correction cannot be stored', async () => {
    const { store, records } = setup();
    const row = await importOne(store);
    vi.spyOn(records, 'updateDuration').mockRejectedValueOnce(
      new Error('locked'),
    );
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await store.getState().correctDuration(row.id, 287.4);
    expect(store.getState().rows[0]).toMatchObject({ durationSec: 250 });
  });

  it("stores a song's meter override and reports it saved", async () => {
    const { store, records } = setup();
    const row = await importOne(store);
    const override = {
      meterBeatsPerBar: GRID_METER.triple,
      barOneSeconds: 1.5,
    };
    await expect(
      store.getState().saveSongMeterOverride(row.id, override),
    ).resolves.toBe(true);
    await expect(records.readSong(row.id)).resolves.toMatchObject(override);
  });

  it('reports a meter override that cannot be stored', async () => {
    const { store, records } = setup();
    const row = await importOne(store);
    vi.spyOn(records, 'saveSongMeterOverride').mockRejectedValueOnce(
      new Error('locked'),
    );
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(
      store
        .getState()
        .saveSongMeterOverride(row.id, { meterBeatsPerBar: GRID_METER.triple }),
    ).resolves.toBe(false);
  });
});
