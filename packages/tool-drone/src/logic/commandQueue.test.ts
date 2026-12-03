import { describe, expect, it } from 'vitest';

import { createCommandQueue } from './commandQueue.ts';

const OK = 0;

function deferred() {
  let resolve: (value: number) => void = () => undefined;
  const promise = new Promise<number>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function flush(): Promise<void> {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
}

describe('createCommandQueue', () => {
  it('sends one command at a time, in order', async () => {
    const sent: string[] = [];
    const first = deferred();
    const queue = createCommandQueue();
    queue.send('a', () => {
      sent.push('a');
      return first.promise;
    });
    queue.send('b', () => {
      sent.push('b');
      return Promise.resolve(OK);
    });
    await flush();
    expect(sent).toEqual(['a']);
    first.resolve(OK);
    await flush();
    expect(sent).toEqual(['a', 'b']);
  });

  it('replaces a waiting command of the same kind with the newer one', async () => {
    const sent: number[] = [];
    const first = deferred();
    const queue = createCommandQueue();
    queue.send('level', () => first.promise);
    for (const level of [1, 2, 3])
      queue.send('level', () => {
        sent.push(level);
        return Promise.resolve(OK);
      });
    first.resolve(OK);
    await flush();
    expect(sent).toEqual([3]);
  });

  it('never moves a command across a start or a stop', async () => {
    const sent: string[] = [];
    const first = deferred();
    const queue = createCommandQueue();
    const record = (name: string) => () => {
      sent.push(name);
      return Promise.resolve(OK);
    };
    queue.sendInOrder('start', () => first.promise);
    queue.send('level', record('level 1'));
    queue.sendInOrder('stop', record('stop'));
    queue.send('level', record('level 2'));
    first.resolve(OK);
    await flush();
    expect(sent).toEqual(['level 1', 'stop', 'level 2']);
  });

  it('keeps sending after a command rejects', async () => {
    const sent: string[] = [];
    const queue = createCommandQueue();
    queue.sendInOrder('a', () => Promise.reject(new Error('gone')));
    queue.sendInOrder('b', () => {
      sent.push('b');
      return Promise.resolve(OK);
    });
    await flush();
    expect(sent).toEqual(['b']);
  });
});
