import {
  Button,
  ButtonRow,
  CANCEL_LABEL,
  createThemedStyles,
  EmptyState,
  NoticeSnackbar,
  nextFromLabel,
  playerWaveBars,
  QUEUE_TEXT,
  repeatAllHint,
  SectionHeader,
  Sheet,
  SheetHint,
  space,
  upNextCountLabel,
  type Notice,
} from '@kitbag/core-design';
import type { QueueSheetProps as ListeningQueueSheetProps } from '@kitbag/core-plugin-api';
import {
  firstPlayable,
  isAbsentEntry,
  isPresetEntry,
  keptSongCount,
  playQueuedNow,
  playQueuedSongNow,
  stopForMetronome,
  queuedSongOf,
  REPEAT,
  markRepeatAllHintSeen,
  setlistWraps,
  useAbsentKinds,
  useAbsentPlayerList,
  useLibrary,
  useLibrarySongs,
  usePlayOrder,
  useShownSong,
  useRepeatAllHintSeen,
  useRepeatMode,
  useStage,
  useUpcoming,
  useUpNextCount,
  type LeftSetlist,
  type PlayerKind,
  type QueuedSong,
  type SetlistEntry,
} from '@kitbag/core-state';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { toolIdOfPlayer } from '../home/playerTools.ts';
import { useSettingsRoutes } from '../settings/settingsRoutes.ts';
import { absentQueueHint, clearQueueBody } from './upNextText.ts';
import { RepeatChip } from './RepeatChip.tsx';
import {
  MetronomeHint,
  NowPlaying,
  PendingRow,
  QueueHint,
  QueuedRow,
  SetlistRow,
  type OpenTool,
} from './QueueRows.tsx';
import {
  leaveForQueued,
  TO_METRONOME,
  useLeaveAfterClose,
} from './usePlayOrderNav.ts';

const useStyles = createThemedStyles(() => ({
  list: { gap: space.controlGap },
}));

interface QueueListProps {
  readonly onPlay: (song: QueuedSong) => void;
  readonly onOpen: (entry: SetlistEntry) => void;
  readonly onClear: () => void;
  readonly onLeave: () => void;
  readonly onOpenTool: OpenTool;
}

function QueuedSection({
  onPlay,
  onClear,
  onOpenTool,
}: Pick<QueueListProps, 'onPlay' | 'onClear' | 'onOpenTool'>) {
  const styles = useStyles();
  const queue = usePlayOrder((s) => s.queue);
  const { pending } = useUpcoming();
  if (queue.length === 0 && pending.length === 0) return null;
  return (
    <>
      <SectionHeader
        label={QUEUE_TEXT.nextInQueue}
        action={
          <Button
            variant="ghost"
            size="target"
            icon="clearQueue"
            iconSize="action"
            label={QUEUE_TEXT.clearQueue}
            onPress={onClear}
          />
        }
      />
      <View style={styles.list}>
        {queue.map((entry, index) => (
          <QueuedRow
            key={entry.id}
            entry={entry}
            index={index}
            count={queue.length}
            onPlay={onPlay}
            onOpenTool={onOpenTool}
          />
        ))}
        {pending.map((song) => (
          <PendingRow
            key={`${song.kind}-${String(song.id)}`}
            song={song}
            onPlay={onPlay}
          />
        ))}
      </View>
    </>
  );
}

function SetlistSection({
  onOpen,
  onLeave,
  onOpenTool,
}: Pick<QueueListProps, 'onOpen' | 'onLeave' | 'onOpenTool'>) {
  const styles = useStyles();
  const { stage, name } = useStage();
  const { setlist: later } = useUpcoming();
  if (stage.setlistId === null) return null;
  return (
    <>
      <SectionHeader
        label={nextFromLabel(name)}
        action={
          <Button
            variant="ghost"
            size="target"
            icon="close"
            iconSize="action"
            label={QUEUE_TEXT.leaveSetlist}
            onPress={onLeave}
          />
        }
      />
      {later.length === 0 ? null : (
        <View style={styles.list}>
          {later.map((entry) => (
            <SetlistRow
              key={entry.item.id}
              entry={entry}
              setlistName={name}
              onOpen={onOpen}
              onOpenTool={onOpenTool}
            />
          ))}
        </View>
      )}
      {later.some(isPresetEntry) ? <MetronomeHint /> : null}
    </>
  );
}

function AbsentHints() {
  const absent = useAbsentPlayerList();
  const queue = usePlayOrder((s) => s.queue);
  const { setlist: later } = useUpcoming();
  const library = useLibrarySongs();
  const shown = useMemo(
    () =>
      absent.filter(
        ({ kind }) =>
          queue.some((entry) => queuedSongOf(entry).kind === kind) ||
          later.some((entry) => isAbsentEntry([kind], entry)),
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

function QueueList(props: QueueListProps) {
  const upNextCount = useUpNextCount();
  const playsAgain = useRepeatMode() !== REPEAT.off;
  return (
    <>
      <QueuedSection
        onPlay={props.onPlay}
        onClear={props.onClear}
        onOpenTool={props.onOpenTool}
      />
      <SetlistSection
        onOpen={props.onOpen}
        onLeave={props.onLeave}
        onOpenTool={props.onOpenTool}
      />
      <AbsentHints />
      {upNextCount === 0 ? (
        <EmptyState
          icon="queue"
          title={QUEUE_TEXT.nothingQueued}
          reason={
            playsAgain
              ? QUEUE_TEXT.nothingQueuedPlaysAgainReason
              : QUEUE_TEXT.nothingQueuedReason
          }
        />
      ) : null}
    </>
  );
}

interface FooterProps {
  readonly canPlay: boolean;
  readonly onDone: () => void;
  readonly onPlayQueue: () => void;
}

function Footer({ canPlay, onDone, onPlayQueue }: FooterProps) {
  if (!canPlay)
    return (
      <ButtonRow>
        <Button fill variant="tonal" label={QUEUE_TEXT.done} onPress={onDone} />
      </ButtonRow>
    );
  return (
    <ButtonRow>
      <Button fill variant="ghost" label={QUEUE_TEXT.done} onPress={onDone} />
      <Button
        fill
        variant="primary"
        icon="play"
        iconSize="sheetButton"
        label={QUEUE_TEXT.playQueue}
        onPress={onPlayQueue}
      />
    </ButtonRow>
  );
}

interface ClearQueueSheetProps {
  readonly visible: boolean;
  readonly bottomInset: number;
  readonly onCancel: () => void;
}

function ClearQueueSheet({
  visible,
  bottomInset,
  onCancel,
}: ClearQueueSheetProps) {
  const queueLength = usePlayOrder((s) => s.queue.length);
  const clearQueue = usePlayOrder((s) => s.clearQueue);
  const { name } = useStage();
  const clear = useCallback(() => {
    void clearQueue().finally(onCancel);
  }, [clearQueue, onCancel]);
  return (
    <Sheet
      visible={visible}
      title="Clear the queue?"
      dismissLabel="Keep the queue"
      bottomInset={bottomInset}
      onDismiss={onCancel}
    >
      <SheetHint>{clearQueueBody(queueLength, name)}</SheetHint>
      <ButtonRow>
        <Button fill variant="ghost" label={CANCEL_LABEL} onPress={onCancel} />
        <Button fill variant="destructive" label="Clear" onPress={clear} />
      </ButtonRow>
    </Sheet>
  );
}

type Shown = 'list' | 'confirm' | null;

export type QueueSheetProps = ListeningQueueSheetProps<Notice, LeftSetlist>;

type StartSong = typeof playQueuedNow;

const stemsOf = (stemSetId: number): QueuedSong => ({
  kind: 'stems',
  id: stemSetId,
});

function useQueuePlay(props: QueueSheetProps) {
  const openEntry = usePlayOrder((s) => s.openEntry);
  const playQueued = usePlayOrder((s) => s.playQueued);
  const exit = useLeaveAfterClose(props, props.visible);
  const { onDismiss, playsInPlace } = props;
  const startHere = useCallback(
    (song: QueuedSong, committing: Promise<unknown>, start: StartSong) => {
      void committing.then(() => start(song, playerWaveBars));
      if (!playsInPlace) exit.leaveFor(leaveForQueued(song));
      onDismiss();
    },
    [playsInPlace, exit, onDismiss],
  );
  const play = useCallback(
    (song: QueuedSong) => {
      startHere(song, playQueued(song), playQueuedSongNow);
    },
    [startHere, playQueued],
  );
  const open = useCallback(
    (entry: SetlistEntry) => {
      if (!isPresetEntry(entry)) {
        startHere(stemsOf(entry.stemSetId), openEntry(entry), playQueuedNow);
        return;
      }
      stopForMetronome();
      void openEntry(entry);
      exit.leaveFor(TO_METRONOME);
      onDismiss();
    },
    [startHere, openEntry, exit, onDismiss],
  );
  const { openToolPage } = useSettingsRoutes();
  const openTool = useCallback(
    (kind: PlayerKind) => {
      exit.after(() => {
        openToolPage(toolIdOfPlayer(kind));
      });
      onDismiss();
    },
    [exit, openToolPage, onDismiss],
  );
  return { play, open, openTool, closed: exit.closed };
}

function useQueueRowActions(props: QueueSheetProps) {
  const queue = usePlayOrder((s) => s.queue);
  const leaveSetlist = useLibrary((s) => s.leaveSetlist);
  const { play, open, openTool, closed } = useQueuePlay(props);
  const { onLeftSetlist } = props;
  const leave = useCallback(() => {
    void leaveSetlist().then((left) => {
      if (left !== null) onLeftSetlist(left);
    });
  }, [leaveSetlist, onLeftSetlist]);
  const absent = useAbsentKinds();
  const first = useMemo(
    () => firstPlayable(queue.map(queuedSongOf), absent),
    [queue, absent],
  );
  const playQueue = useCallback(() => {
    if (first !== undefined) play(first);
  }, [first, play]);
  const hasPlayable = first !== undefined;
  return { play, open, openTool, leave, closed, playQueue, hasPlayable };
}

function useRepeatAllHint(): string | undefined {
  const mode = useRepeatMode();
  const seen = useRepeatAllHintSeen();
  const { stage, name } = useStage();
  if (mode !== REPEAT.all || seen) return undefined;
  return repeatAllHint(setlistWraps(stage) ? name : null);
}

function useNothingPlaying(): boolean {
  return useShownSong() === null;
}

export function QueueSheet(props: QueueSheetProps) {
  const { visible, bottomInset, onDismiss } = props;
  const [confirming, setConfirming] = useState(false);
  const upNextCount = useUpNextCount();
  const idle = useNothingPlaying();
  const actions = useQueueRowActions(props);
  const hint = useRepeatAllHint();
  const shown: Shown = !visible ? null : confirming ? 'confirm' : 'list';
  const askClear = useCallback(() => {
    setConfirming(true);
  }, []);
  const backToList = useCallback(() => {
    setConfirming(false);
  }, []);
  const dismiss = useCallback(() => {
    setConfirming(false);
    onDismiss();
  }, [onDismiss]);
  const hintShown = hint !== undefined;
  const { closed: leaveOnClose } = actions;
  const closed = useCallback(() => {
    if (hintShown) markRepeatAllHintSeen();
    leaveOnClose();
  }, [hintShown, leaveOnClose]);
  return (
    <>
      <Sheet
        visible={shown === 'list'}
        title={QUEUE_TEXT.queue}
        titleDetail={
          upNextCount === 0 ? undefined : upNextCountLabel(upNextCount)
        }
        titleAction={<RepeatChip />}
        {...(hint === undefined ? {} : { hint })}
        dismissLabel={QUEUE_TEXT.closeQueue}
        bottomInset={bottomInset}
        onDismiss={dismiss}
        onClosed={closed}
        pinnedBelowBar
        notice={<NoticeSnackbar inline notice={props.notice} />}
        footer={
          <Footer
            canPlay={idle && actions.hasPlayable}
            onDone={dismiss}
            onPlayQueue={actions.playQueue}
          />
        }
      >
        <NowPlaying />
        <QueueList
          onPlay={actions.play}
          onOpen={actions.open}
          onClear={askClear}
          onLeave={actions.leave}
          onOpenTool={actions.openTool}
        />
      </Sheet>
      <ClearQueueSheet
        visible={shown === 'confirm'}
        bottomInset={bottomInset}
        onCancel={backToList}
      />
    </>
  );
}
