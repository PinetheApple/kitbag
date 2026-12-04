import { useMiniPlayerShown } from '@/listening/MiniPlayer';

import { useDockedTool } from './useDockedTool';
import { useDockSettled } from './useDockSettled';

export function useSongMiniPlayerDocked(): boolean {
  const shown = useMiniPlayerShown();
  const settled = useDockSettled();
  return shown && settled;
}

export function useAnyMiniPlayerDocked(): boolean {
  const song = useMiniPlayerShown();
  const tool = useDockedTool();
  const settled = useDockSettled();
  return (song || tool !== undefined) && settled;
}
