import { useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';

import { MiniPlayer, useMiniPlayerShown } from '@/listening/MiniPlayer';
import { useMixerFrame } from '@/listening/useMixerFrame';
import { useLibraryRoutes } from '@/runtime/libraryRoutes';

import { useDockedTool } from './useDockedTool';

export interface DockedMiniPlayerProps {
  readonly bottomInset: number;
  readonly onOpenQueue: () => void;
}

export function DockedMiniPlayer({
  bottomInset,
  onOpenQueue,
}: DockedMiniPlayerProps) {
  const routes = useLibraryRoutes();
  const router = useRouter();
  const song = useMiniPlayerShown();
  const tool = useDockedTool();
  const route = tool?.route;
  const openTool = useCallback(() => {
    if (route !== undefined) router.push(route as Href);
  }, [router, route]);
  if (song)
    return (
      <MiniPlayer
        usePlayhead={useMixerFrame}
        bottomInset={bottomInset}
        onOpenSong={routes.openSong}
        onOpenStemSet={routes.openStemSet}
        onOpenQueue={onOpenQueue}
      />
    );
  if (tool === undefined) return null;
  const { Player } = tool.miniPlayer;
  return <Player bottomInset={bottomInset} onOpen={openTool} />;
}
