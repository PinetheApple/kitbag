import { afterEach, describe, expect, it } from 'vitest';

import { createPlayQueueRepository } from './play-queue-repository';
import { createSongLibraryRepository } from './song-library-repository';
import { createSongPresetRepository } from './song-preset-repository';
import { openTestDatabase } from './sqlite.test-helper';

const open: ReturnType<typeof openTestDatabase>[] = [];

afterEach(() => {
  for (const { connection } of open.splice(0)) connection.close();
});

const PATH = 'songs/a/a.mp3';
const OTHER_PATH = 'songs/other/other.mp3';

const CLICK = {
  name: 'a',
  bpm: 120,
  beatsPerBar: 4,
  subdivision: 1,
  accents: new Uint8Array([2, 1, 1, 1]),
  polyEnabled: false,
  polyBeats: 0,
  sound: 0,
};

function setup() {
  const handle = openTestDatabase();
  open.push(handle);
  const records = createSongLibraryRepository(handle);
  const insert = (uuid: string) =>
    records.insertSong({
      uuid,
      title: uuid,
      artist: '',
      filePath: PATH,
      durationSec: 1,
      format: 'mp3',
    });
  const deleteAgain = async (id: number) => {
    const deleted = await records.deleteSong(id);
    if (deleted === undefined) throw new Error('not deleted');
    return deleted;
  };
  const presets = createSongPresetRepository(handle);
  const queue = createPlayQueueRepository(handle);
  const queuedIds = async () =>
    (await queue.list()).map(({ songId }) => songId);
  return { records, insert, deleteAgain, presets, queue, queuedIds };
}

const paths = async (records: ReturnType<typeof setup>['records']) =>
  (await records.listSongFiles()).map(({ filePath }) => filePath);

describe('restoring a deleted song', () => {
  it('puts the row back and lets go of its files', async () => {
    const { records, insert, deleteAgain } = setup();
    const deleted = await deleteAgain(await insert('a'));
    expect(await records.restoreSong(deleted)).toEqual({ restored: true });
    expect(await paths(records)).toEqual([PATH]);
    expect(await records.listHeldSongFiles()).toEqual([]);
  });

  it('is skipped when the same song already came back under a new id', async () => {
    const { records, insert, deleteAgain } = setup();
    const deleted = await deleteAgain(await insert('a'));
    await insert('a');
    expect(await records.restoreSong(deleted)).toEqual({ restored: false });
    expect(await paths(records)).toEqual([PATH]);
    expect(await records.listHeldSongFiles()).toHaveLength(1);
  });

  it('links its presets and queue place to the song that came back under a new id', async () => {
    const { records, insert, deleteAgain, presets, queue, queuedIds } = setup();
    const id = await insert('a');
    const other = await records.insertSong({
      uuid: 'other',
      title: 'other',
      artist: '',
      filePath: OTHER_PATH,
      durationSec: 1,
      format: 'mp3',
    });
    const preset = await presets.saveForLibrarySong(id, CLICK);
    await queue.add({ kind: 'song', id });
    await queue.add({ kind: 'song', id: other });
    const deleted = await deleteAgain(id);
    const back = await insert('a');
    expect(await records.restoreSong(deleted)).toEqual({ restored: false });
    expect((await presets.get(preset.id))?.librarySongId).toBe(back);
    expect(await queuedIds()).toEqual([back, other]);
  });

  it('keeps one queue entry when the song that came back is already queued', async () => {
    const { records, insert, deleteAgain, queue, queuedIds } = setup();
    const id = await insert('a');
    await queue.add({ kind: 'song', id });
    const deleted = await deleteAgain(id);
    const back = await insert('a');
    await queue.add({ kind: 'song', id: back });
    expect(await records.restoreSong(deleted)).toEqual({ restored: false });
    expect(await queuedIds()).toEqual([back]);
  });

  it('still happens when another song shares its file', async () => {
    const { records, insert, deleteAgain } = setup();
    const deleted = await deleteAgain(await insert('a'));
    await insert('b');
    expect(await records.restoreSong(deleted)).toEqual({ restored: true });
    expect(await paths(records)).toEqual([PATH, PATH]);
  });
});
