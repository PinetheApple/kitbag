import { afterEach, describe, expect, it } from 'vitest';

import { createSongLibraryRepository } from './song-library-repository';
import { openTestDatabase } from './sqlite.test-helper';

const open: ReturnType<typeof openTestDatabase>[] = [];

afterEach(() => {
  for (const { connection } of open.splice(0)) connection.close();
});

const PATH = 'songs/a/a.mp3';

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
  return { records, insert, deleteAgain };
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

  it('still happens when another song shares its file', async () => {
    const { records, insert, deleteAgain } = setup();
    const deleted = await deleteAgain(await insert('a'));
    await insert('b');
    expect(await records.restoreSong(deleted)).toEqual({ restored: true });
    expect(await paths(records)).toEqual([PATH, PATH]);
  });
});
