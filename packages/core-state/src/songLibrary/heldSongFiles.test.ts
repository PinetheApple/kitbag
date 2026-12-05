import { createPlayQueueRepository } from '@kitbag/core-db/src/play-queue-repository';
import { createSongPresetRepository } from '@kitbag/core-db/src/song-preset-repository';
import { describe, expect, it, vi } from 'vitest';

import {
  fakeFiles,
  fakeFitter,
  importOne,
  JOB_ID,
  setup,
  SONG_PATH,
} from './store.test-helper.ts';
import { createSongLibraryStore } from './store.ts';

type Env = ReturnType<typeof setup>;

function relaunch(env: Env, fake = fakeFiles()) {
  const store = createSongLibraryStore({
    records: () => env.records,
    files: () => fake.files,
    newUuid: () => 'relaunched',
    openSong: () => env.openSong,
    fitTempo: () => fakeFitter(),
    now: () => Date.now(),
  });
  return { store, files: fake.files };
}

async function addSong(env: Env, uuid: string, filePath: string) {
  return env.records.insertSong({
    uuid,
    title: uuid,
    artist: '',
    filePath,
    durationSec: 1,
    format: 'mp3',
  });
}

async function killedBeforeFilesWent(env: Env, uuid: string, filePath: string) {
  await env.records.deleteSong(await addSong(env, uuid, filePath));
}

async function replaceRestores(env: Env) {
  const deleted = env.store.getState().deletedSong;
  if (deleted === null) throw new Error('no Undo offered');
  const { uuid, filePath, id } = deleted.song.row;
  const back = await addSong(env, uuid, filePath);
  expect(back).not.toBe(id);
  return back;
}

describe('files of a deleted song', () => {
  it('are removed at the next start when the app died during Undo', async () => {
    const env = setup();
    const row = await importOne(env.store);
    await env.store.getState().deleteRowWithUndo(row);
    expect(env.files.deleteSongFolder).not.toHaveBeenCalled();
    const next = relaunch(env);
    await next.store.getState().start();
    expect(next.files.deleteSongFolder.mock.calls).toEqual([['f1']]);
    expect(await env.records.listHeldSongFiles()).toEqual([]);
    const after = relaunch(env);
    await after.store.getState().start();
    expect(after.files.deleteSongFolder).not.toHaveBeenCalled();
  });

  it('are never removed while a Library row still points at them', async () => {
    const env = setup();
    await killedBeforeFilesWent(env, 'gone', 'songs/gone/Gone.mp3');
    await killedBeforeFilesWent(env, 'shared', 'songs/shared/A.mp3');
    await addSong(env, 'restored', 'songs/shared/B.mp3');
    await killedBeforeFilesWent(env, 'loose', 'music/Loose.mp3');
    await addSong(env, 'again', 'music/Loose.mp3');
    const next = relaunch(env);
    await next.store.getState().start();
    expect(next.files.deleteSongFolder.mock.calls).toEqual([['gone']]);
    expect(next.files.deleteLibraryFile).not.toHaveBeenCalled();
    expect(await env.records.listHeldSongFiles()).toEqual([]);
  });

  it('stay on disk while their Undo is still offered', async () => {
    const env = setup();
    const row = await importOne(env.store);
    await env.store.getState().deleteRowWithUndo(row);
    await env.store.getState().start();
    expect(env.files.deleteSongFolder).not.toHaveBeenCalled();
    await env.store.getState().undoDeleteSong();
    expect(env.store.getState().rows).toEqual([row]);
    expect(await env.records.listHeldSongFiles()).toEqual([]);
  });

  it('stay on disk when Undo is tapped while start reads the library', async () => {
    const env = setup();
    const row = await importOne(env.store);
    await env.store.getState().deleteRowWithUndo(row);
    const listHeld = env.records.listHeldSongFiles.bind(env.records);
    const listFiles = env.records.listSongFiles.bind(env.records);
    const restore = env.records.restoreSong.bind(env.records);
    let filesRead: () => void = () => undefined;
    const read = new Promise<void>((resolve) => {
      filesRead = resolve;
    });
    let tapped = false;
    let undoing = Promise.resolve();
    vi.spyOn(env.records, 'restoreSong').mockImplementation(async (song) => {
      await read;
      return restore(song);
    });
    vi.spyOn(env.records, 'listHeldSongFiles').mockImplementation(async () => {
      const held = await listHeld();
      tapped = true;
      undoing = env.store.getState().undoDeleteSong();
      return held;
    });
    vi.spyOn(env.records, 'listSongFiles').mockImplementation(async () => {
      const files = await listFiles();
      if (tapped) filesRead();
      return files;
    });
    await env.store.getState().start();
    await undoing;
    expect(env.files.deleteSongFolder).not.toHaveBeenCalled();
    expect(env.store.getState().rows).toEqual([row]);
  });

  it('leave stem song folders alone', async () => {
    const env = setup();
    await env.store.getState().importStemFolder();
    await killedBeforeFilesWent(env, 'gone', 'songs/gone/Gone.mp3');
    const next = relaunch(env);
    next.files.listStemFolders.mockResolvedValue([JOB_ID]);
    await next.store.getState().start();
    expect(next.files.deleteSongFolder.mock.calls).toEqual([['gone']]);
    expect(next.files.deleteStemFolder).not.toHaveBeenCalled();
    expect(next.files.deleteLibraryFile).not.toHaveBeenCalled();
  });

  it('are tried again at the next start when they could not be removed', async () => {
    const env = setup();
    await killedBeforeFilesWent(env, 'gone', 'songs/gone/Gone.mp3');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const next = relaunch(env);
    next.files.deleteSongFolder.mockRejectedValueOnce(new Error('busy'));
    await next.store.getState().start();
    expect(await env.records.listHeldSongFiles()).toHaveLength(1);
    const after = relaunch(env);
    await after.store.getState().start();
    expect(after.files.deleteSongFolder.mock.calls).toEqual([['gone']]);
    expect(await env.records.listHeldSongFiles()).toEqual([]);
  });

  it('stay on disk when the Undo closes after a Replace restored their row', async () => {
    const env = setup();
    const row = await importOne(env.store);
    await env.store.getState().deleteRowWithUndo(row);
    await replaceRestores(env);
    await env.store.getState().dismissDeletedSong();
    expect(env.files.deleteSongFolder).not.toHaveBeenCalled();
    expect(env.files.deleteLibraryFile).not.toHaveBeenCalled();
    expect(await env.records.listHeldSongFiles()).toEqual([]);
  });

  it('stay on disk, and stay held, when the Library cannot be read as Undo closes', async () => {
    const env = setup();
    const row = await importOne(env.store);
    await env.store.getState().deleteRowWithUndo(row);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(env.records, 'listSongFiles').mockRejectedValueOnce(
      new Error('locked'),
    );
    await env.store.getState().dismissDeletedSong();
    expect(env.files.deleteSongFolder).not.toHaveBeenCalled();
    expect(env.files.deleteLibraryFile).not.toHaveBeenCalled();
    expect(await env.records.listHeldSongFiles()).toHaveLength(1);
  });

  it("stay on disk when Undo's restore fails while a restored row points at them", async () => {
    const env = setup();
    const row = await importOne(env.store);
    await env.store.getState().deleteRowWithUndo(row);
    await replaceRestores(env);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(env.records, 'restoreSong').mockRejectedValueOnce(
      new Error('taken'),
    );
    await env.store.getState().undoDeleteSong();
    expect(env.files.deleteSongFolder).not.toHaveBeenCalled();
    expect(env.files.deleteLibraryFile).not.toHaveBeenCalled();
  });

  it('come back as one row when Undo is tapped after a Replace restored them', async () => {
    const env = setup();
    const row = await importOne(env.store);
    await env.store.getState().deleteRowWithUndo(row);
    await replaceRestores(env);
    await env.store.getState().undoDeleteSong();
    const paths = (await env.records.listSongFiles()).map((s) => s.filePath);
    expect(paths).toEqual([SONG_PATH]);
    expect(env.store.getState().rows).toHaveLength(1);
    expect(env.files.deleteSongFolder).not.toHaveBeenCalled();
    expect(env.files.deleteLibraryFile).not.toHaveBeenCalled();
    expect(await env.records.listHeldSongFiles()).toEqual([]);
  });

  it('get their presets and queue place back when Undo is tapped after a Replace restored them', async () => {
    const env = setup();
    const row = await importOne(env.store);
    const presets = createSongPresetRepository(env.handle);
    const queue = createPlayQueueRepository(env.handle);
    const preset = await presets.saveForLibrarySong(row.id, {
      name: row.title,
      bpm: 120,
      beatsPerBar: 4,
      subdivision: 1,
      accents: new Uint8Array([2, 1, 1, 1]),
      polyEnabled: false,
      polyBeats: 0,
      sound: 0,
    });
    await queue.add({ kind: 'song', id: row.id });
    await env.store.getState().deleteRowWithUndo(row);
    const back = await replaceRestores(env);
    await env.store.getState().undoDeleteSong();
    expect((await presets.get(preset.id))?.librarySongId).toBe(back);
    expect((await queue.list()).map(({ songId }) => songId)).toEqual([back]);
  });

  it('stay on disk when a delete without Undo removes a row sharing them', async () => {
    const env = setup();
    const row = await importOne(env.store);
    await addSong(env, 'f1', SONG_PATH);
    await env.store.getState().deleteRow(row);
    expect(env.files.deleteSongFolder).not.toHaveBeenCalled();
    expect(env.files.deleteLibraryFile).not.toHaveBeenCalled();
    expect(await env.records.listHeldSongFiles()).toEqual([]);
  });

  it('come back with their row when Undo is tapped while another song shares them', async () => {
    const env = setup();
    const row = await importOne(env.store);
    await addSong(env, 'other', SONG_PATH);
    await env.store.getState().deleteRowWithUndo(row);
    await env.store.getState().undoDeleteSong();
    expect(await env.records.listSongFiles()).toHaveLength(2);
    expect(env.store.getState().rows).toContainEqual(row);
    expect(await env.records.listHeldSongFiles()).toEqual([]);
  });

  it('stay on disk, and stay held, when the Library cannot be read on a delete without Undo', async () => {
    const env = setup();
    const row = await importOne(env.store);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(env.records, 'listSongFiles').mockRejectedValueOnce(
      new Error('locked'),
    );
    await env.store.getState().deleteRow(row);
    expect(env.files.deleteSongFolder).not.toHaveBeenCalled();
    expect(env.files.deleteLibraryFile).not.toHaveBeenCalled();
    expect(await env.records.listHeldSongFiles()).toHaveLength(1);
  });

  it('are forgotten once Undo is dismissed and the folder is gone', async () => {
    const env = setup();
    const row = await importOne(env.store);
    await env.store.getState().deleteRowWithUndo(row);
    await env.store.getState().dismissDeletedSong();
    expect(env.files.deleteSongFolder.mock.calls).toEqual([['f1']]);
    expect(await env.records.listHeldSongFiles()).toEqual([]);
  });

  it('are forgotten once a delete without Undo has removed the folder', async () => {
    const env = setup();
    const row = await importOne(env.store);
    await env.store.getState().deleteRow(row);
    expect(env.files.deleteSongFolder.mock.calls).toEqual([['f1']]);
    expect(await env.records.listHeldSongFiles()).toEqual([]);
  });

  it('of a delete without Undo that could not remove them go at the next start', async () => {
    const env = setup();
    const row = await importOne(env.store);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    env.files.deleteSongFolder.mockRejectedValueOnce(new Error('killed'));
    await env.store.getState().deleteRow(row);
    const next = relaunch(env);
    await next.store.getState().start();
    expect(next.files.deleteSongFolder.mock.calls).toEqual([['f1']]);
    expect(await env.records.listHeldSongFiles()).toEqual([]);
  });

  it('are kept, and the record cleared, when their row came back before the start', async () => {
    const env = setup();
    await killedBeforeFilesWent(env, 'back', 'songs/back/Back.mp3');
    await addSong(env, 'back', 'songs/back/Back.mp3');
    const next = relaunch(env);
    await next.store.getState().start();
    expect(next.files.deleteSongFolder).not.toHaveBeenCalled();
    expect(next.files.deleteLibraryFile).not.toHaveBeenCalled();
    expect(await env.records.listHeldSongFiles()).toEqual([]);
  });
});
