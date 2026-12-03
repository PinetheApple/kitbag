import { useStore } from 'zustand';

import { instrumentStore, type InstrumentStore } from './store.ts';

export function useInstrument<T>(selector: (state: InstrumentStore) => T): T {
  return useStore(instrumentStore, selector);
}
