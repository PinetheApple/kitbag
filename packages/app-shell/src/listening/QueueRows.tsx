import {
  Badge,
  createThemedStyles,
  DragListRow,
  type DragHandleLook,
  Icon,
  minTouchTargetDp,
  PlainListRow,
  QUEUE_TEXT,
  queueSheet,
  pendingRowLabel,
  queuedRowLabel,
  removeFromQueueLabel,
  setlistPlaceParts,
  RowText,
  SectionHeader,
  space,
  textRoles,
  textStyle,
  usePlainRowStyles,
} from '@kitbag/core-design';
import type { OpenPlayerTool } from '@kitbag/core-plugin-api';
import {
  absentPlayerOfEntry,
  absentPlayerOfSong,
  entryName,
  installToPlayText,
  isPresetEntry,
  keptSongCount,
  queuedSongFacts,
  queuedSongOf,
  queuedSongTitle,
  STEMS_BADGE,
  stemFacts,
  useAbsentPlayerList,
  useLibrary,
  useLibrarySongs,
  usePlayOrder,
  useSetlistSpot,
  useShownSong,
  useSongPlayer,
  useLiveStemPlayer,
  useStemSongs,
  useUpcoming,
  type PlayerKind,
  type PlayOrderStore,
  type QueuedSong,
  type SetlistEntry,
} from '@kitbag/core-state';
import { useCallback, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useShownPlaying } from './nowPlaying.ts';
import { playStateSubtitle } from './rowText.ts';
import {
  absentQueueHint,
  absentSetlistSubtitle,
  setlistRowLabel,
  setlistRowSubtitle,
} from './upNextText.ts';

type PlayQueueEntry = PlayOrderStore['queue'][number];

const NOW_BADGE = 'NOW';
const QUEUE_HANDLE: DragHandleLook = { size: 'queueHandle', color: 'text3' };

const useStyles = createThemedStyles((theme) => ({
  trailing: { flexDirection: 'row', alignItems: 'center' },
  badges: { gap: queueSheet.badgeGap },
  badgeSlot: { alignSelf: 'flex-end' },
  hint: { flexDirection: 'row', alignItems: 'flex-start', gap: space.chipGap },
  hintText: {
    flex: 1,
    ...textStyle(textRoles.rowSubtitle),
    color: theme.color.text2,
  },
  iconTarget: {
    width: minTouchTargetDp,
    height: minTouchTargetDp,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

function StemsBadge() {
  return <Badge label={STEMS_BADGE} />;
}

function MetronomeBadge() {
  return (
    <Badge tone="strong" icon="metronome" label={QUEUE_TEXT.metronomeBadge} />
  );
}

export function QueueHint({ text }: { readonly text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.hint}>
      <Icon name="info" size="action" color="text2" />
      <Text style={styles.hintText}>{text}</Text>
    </View>
  );
}

export function MetronomeHint() {
  return <QueueHint text={QUEUE_TEXT.metronomeHint} />;
}

export type OpenTool = OpenPlayerTool<PlayerKind>;

export function AbsentHints() {
  const absent = useAbsentPlayerList();
  const queue = usePlayOrder((s) => s.queue);
  const { setlist: later } = useUpcoming();
  const library = useLibrarySongs();
  const shown = useMemo(
    () =>
      absent.filter(
        (player) =>
          queue.some((entry) =>
            absentPlayerOfSong([player], queuedSongOf(entry)),
          ) || later.some((entry) => absentPlayerOfEntry([player], entry)),
      ),
    [absent, queue, later],
  );
  return shown.map((player) => (
    <QueueHint
      key={player.kind}
      text={absentQueueHint(player, keptSongCount(library, player.kind))}
    />
  ));
}

interface NowPlayingRowProps {
  readonly title: string;
  readonly subtitle: string;
  readonly stems: boolean;
}

function NowPlayingRow({ title, subtitle, stems }: NowPlayingRowProps) {
  const styles = useStyles();
  const row = usePlainRowStyles();
  return (
    <View
      accessible
      accessibilityLabel={`${QUEUE_TEXT.nowPlaying}: ${title}`}
      style={[row.row, row.active]}
    >
      <View style={row.press}>
        <RowText title={title} subtitle={subtitle} />
        <View style={styles.badges}>
          {stems ? (
            <View style={styles.badgeSlot}>
              <StemsBadge />
            </View>
          ) : null}
          <View style={styles.badgeSlot}>
            <Badge tone="accent" variant="filled" label={NOW_BADGE} />
          </View>
        </View>
      </View>
    </View>
  );
}

function StemNowPlaying({ setId }: { readonly setId: number }) {
  const title = useLiveStemPlayer((s) => s.title);
  const stems = useStemSongs();
  const spot = useSetlistSpot(setId);
  const playing = useShownPlaying('stems');
  return (
    <NowPlayingRow
      title={title}
      subtitle={playStateSubtitle(
        playing,
        spot === null ? [stemFacts(setId, stems)] : setlistPlaceParts(spot),
      )}
      stems
    />
  );
}

function SongNowPlaying({ songId }: { readonly songId: number }) {
  const title = useSongPlayer((s) => s.title);
  const library = useLibrarySongs();
  const facts = queuedSongFacts({ kind: 'song', id: songId }, library);
  const playing = useShownPlaying('song');
  return (
    <NowPlayingRow
      title={title}
      subtitle={playStateSubtitle(playing, [facts])}
      stems={false}
    />
  );
}

function nowPlayingRow(shown: QueuedSong | null) {
  if (shown === null) return null;
  if (shown.kind === 'stems') return <StemNowPlaying setId={shown.id} />;
  return <SongNowPlaying songId={shown.id} />;
}

export function NowPlaying() {
  const row = nowPlayingRow(useShownSong());
  if (row === null) return null;
  return (
    <>
      <SectionHeader label={QUEUE_TEXT.nowPlaying} />
      {row}
    </>
  );
}

interface RemoveKeyProps {
  readonly label: string;
  readonly onPress: () => void;
}

function RemoveKey({ label, onPress }: RemoveKeyProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.iconTarget}
      onPress={onPress}
    >
      <Icon name="close" size="transportSmall" color="text2" />
    </Pressable>
  );
}

interface QueuedRowProps {
  readonly entry: PlayQueueEntry;
  readonly index: number;
  readonly count: number;
  readonly onPlay: (song: QueuedSong) => void;
  readonly onOpenTool: OpenTool;
}

export function QueuedRow({
  entry,
  index,
  count,
  onPlay,
  onOpenTool,
}: QueuedRowProps) {
  const styles = useStyles();
  const library = useLibrarySongs();
  const moveQueued = usePlayOrder((s) => s.moveQueued);
  const removeQueued = usePlayOrder((s) => s.removeQueued);
  const song = useMemo(() => queuedSongOf(entry), [entry]);
  const absent = absentPlayerOfSong(useAbsentPlayerList(), song);
  const install = absent === undefined ? null : installToPlayText(absent.tool);
  const title = queuedSongTitle(song, library);
  const onMove = useCallback(
    (_from: number, to: number) => {
      void moveQueued(song, to);
    },
    [moveQueued, song],
  );
  const reorder = useMemo(
    () => ({ index, count, onMove }),
    [index, count, onMove],
  );
  const play = useCallback(() => {
    if (absent === undefined) onPlay(song);
    else onOpenTool(absent.kind);
  }, [absent, onPlay, onOpenTool, song]);
  const remove = useCallback(() => {
    void removeQueued(song);
  }, [removeQueued, song]);
  const swipe = useMemo(
    () => ({
      label: QUEUE_TEXT.remove,
      onRemove: () => removeQueued(song).then(() => true),
    }),
    [removeQueued, song],
  );
  return (
    <DragListRow
      title={title}
      subtitle={install ?? queuedSongFacts(song, library)}
      needsInstall={install !== null}
      reorder={reorder}
      swipe={swipe}
      handle={QUEUE_HANDLE}
      trailing={
        <View style={styles.trailing}>
          {song.kind === 'stems' ? <StemsBadge /> : null}
          <RemoveKey label={removeFromQueueLabel(title)} onPress={remove} />
        </View>
      }
      accessibilityLabel={queuedRowLabel(
        index + 1,
        title,
        install ?? undefined,
      )}
      onPress={play}
    />
  );
}

interface PendingRowProps {
  readonly song: QueuedSong;
  readonly onPlay: (song: QueuedSong) => void;
}

export function PendingRow({ song, onPlay }: PendingRowProps) {
  const styles = useStyles();
  const library = useLibrarySongs();
  const title = queuedSongTitle(song, library);
  const play = useCallback(() => {
    onPlay(song);
  }, [onPlay, song]);
  return (
    <PlainListRow
      title={title}
      subtitle={queuedSongFacts(song, library)}
      trailing={
        <View style={styles.trailing}>
          {song.kind === 'stems' ? <StemsBadge /> : null}
        </View>
      }
      accessibilityLabel={pendingRowLabel(title)}
      onPress={play}
    />
  );
}

interface SetlistRowProps {
  readonly entry: SetlistEntry;
  readonly setlistName: string;
  readonly onOpen: (entry: SetlistEntry) => void;
  readonly onOpenTool: OpenTool;
}

export function SetlistRow({
  entry,
  setlistName,
  onOpen,
  onOpenTool,
}: SetlistRowProps) {
  const styles = useStyles();
  const stems = useStemSongs();
  const skipSetlistEntry = useLibrary((s) => s.skipSetlistEntry);
  const absent = absentPlayerOfEntry(useAbsentPlayerList(), entry);
  const open = useCallback(() => {
    if (absent === undefined) onOpen(entry);
    else onOpenTool(absent.kind);
  }, [absent, onOpen, onOpenTool, entry]);
  const skip = useCallback(() => {
    skipSetlistEntry(entry.item.id);
  }, [skipSetlistEntry, entry]);
  const title = entryName(entry, stems);
  const install = absent === undefined ? null : installToPlayText(absent.tool);
  return (
    <PlainListRow
      title={title}
      subtitle={
        absent === undefined
          ? setlistRowSubtitle(entry, setlistName, stems)
          : absentSetlistSubtitle(setlistName, absent.tool)
      }
      needsInstall={install !== null}
      trailing={
        <View style={styles.trailing}>
          {isPresetEntry(entry) ? <MetronomeBadge /> : <StemsBadge />}
          <RemoveKey label={`Skip ${title} this time`} onPress={skip} />
        </View>
      }
      accessibilityLabel={setlistRowLabel(title, setlistName, install)}
      onPress={open}
    />
  );
}
