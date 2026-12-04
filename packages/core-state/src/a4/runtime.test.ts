import { KB_TUNER_A4_HZ } from '@kitbag/core-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { settle } from '../testing/settle.test-helper.ts';
import { makeA4Fakes } from './store.test-helper.ts';

const ORCHESTRAL_A4 = 442;

describe('A4 runtime', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('throws on use when nothing is configured', async () => {
    const { getA4Commands } = await import('./runtime.ts');
    expect(getA4Commands).toThrow('not configured');
  });

  it('importing the store singleton does not resolve the commands', async () => {
    await expect(import('./store.ts')).resolves.toBeDefined();
  });

  it('configures once and rejects different commands', async () => {
    const { configureA4Commands } = await import('./runtime.ts');
    const { commands } = makeA4Fakes();
    configureA4Commands(commands);

    expect(() => {
      configureA4Commands(commands);
    }).not.toThrow();
    expect(() => {
      configureA4Commands(makeA4Fakes().commands);
    }).toThrow('already configured');
  });

  it('the singleton pushes through the commands configured after import', async () => {
    const { a4Store } = await import('./store.ts');
    const { configureA4Commands } = await import('./runtime.ts');
    const fakes = makeA4Fakes();
    configureA4Commands(fakes.commands);

    await a4Store.getState().push();
    a4Store.getState().setA4(ORCHESTRAL_A4);
    await settle();
    expect(fakes.sent).toEqual([KB_TUNER_A4_HZ.default, ORCHESTRAL_A4]);
    expect(a4Store.getState().pushError).toBeNull();
  });
});
