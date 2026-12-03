import { useStore } from 'zustand';

import { a4Store, type A4Store } from './store.ts';

export function useA4<T>(selector: (state: A4Store) => T): T {
  return useStore(a4Store, selector);
}
