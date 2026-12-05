import {
  Badge,
  Button,
  createThemedStyles,
  metronomeSheet,
  metronome,
  opacity,
  Sheet,
  SheetHint,
  size,
  space,
  textRoles,
  textStyle,
  QUEUE_TEXT,
  TRANSPARENT,
  UnsavedDot,
  useAfterSheetClosed,
} from '@kitbag/core-design';
import type { OpenPlayerTool } from '@kitbag/core-plugin-api';
import {
  installToPlayText,
  keptSongCount,
  STEMS_BADGE,
  useAbsentPlayerList,
  useLibrary,
  useLibrarySongs,
  type ActiveSet,
  type PlayerKind,
  type SetlistEntry,
} from '@kitbag/core-state';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  absentEntriesHint,
  songListHint,
  songListRows,
  songRowSpoken,
  songRowTempo,
  STEM_SONG_HINT,
  type SongListRow,
} from '../logic/songList.ts';
import { type ErrorSetter } from '../library/sheets.tsx';
import { nowRowA11yLabel } from '../logic/setlistChip.ts';
import { useSheetStyles } from './sheetStyles.ts';
import { useOpenStemPlayer } from './useOpenStemPlayer.ts';
import { NowRowActions, useLoadedSongUnsaved } from './UnsavedChanges.tsx';

const NO_ENTRIES: readonly SetlistEntry[] = [];
const UNSAVED_NAME_LINES = 2;
const useStyles = createThemedStyles((theme) => ({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    columnGap: space.sectionGap,
    rowGap: space.controlGap,
    minHeight: metronomeSheet.songRow,
    paddingHorizontal: metronomeSheet.songRowH,
    paddingVertical: space.controlGap,
    borderBottomWidth: size.stroke,
    borderBottomColor: theme.color.line,
  },
  rowNow: {
    borderRadius: metronomeSheet.songRowRadius,
    borderBottomColor: TRANSPARENT,
    backgroundColor: theme.songNowFill,
  },
  number: {
    ...textStyle(textRoles.setlistSongMeta),
    width: metronomeSheet.songNumberWidth,
    textAlign: 'right',
    color: theme.color.text3,
  },
  numberUnsaved: {
    width: 'auto',
  },
  trail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sectionGap,
    marginLeft: 'auto',
  },
  nameLine: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: metronomeSheet.nowNameMin,
    minWidth: metronomeSheet.nowNameMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: metronome.unsavedDotGap,
  },
  name: {
    ...textStyle(textRoles.menuRow),
    flexShrink: 1,
    minWidth: 0,
    color: theme.color.text,
  },
  nameNow: textStyle(textRoles.menuRowNow),
  absentLines: {
    flexShrink: 1,
    minWidth: 0,
  },
  absentName: {
    opacity: opacity.upcoming,
  },
  installLine: {
    ...textStyle(textRoles.rowSubtitle),
    color: theme.color.amberInk,
  },
  bpm: {
    ...textStyle(textRoles.setlistSongMeta),
    color: theme.color.text2,
  },
}));

interface SongRowProps {
  readonly row: SongListRow;
  readonly onPick: (row: SongListRow) => void;
  readonly onSaveError: ErrorSetter;
}

function AbsentName({
  name,
  tool,
}: {
  readonly name: string;
  readonly tool: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.absentLines}>
      <Text style={[styles.name, styles.absentName]}>{name}</Text>
      <Text style={styles.installLine}>{installToPlayText(tool)}</Text>
    </View>
  );
}

function SongRow({
  row,
  onPick,
  onSaveError,
  unsaved,
}: SongRowProps & { readonly unsaved: boolean }) {
  const styles = useStyles();
  const handlePress = useCallback(() => {
    onPick(row);
  }, [onPick, row]);
  const spoken = songRowSpoken(row);
  const tempo = songRowTempo(row);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={row.now ? nowRowA11yLabel(spoken, unsaved) : spoken}
      accessibilityState={{ selected: row.now }}
      style={[styles.row, row.now && styles.rowNow]}
      onPress={handlePress}
    >
      <Text style={[styles.number, unsaved && styles.numberUnsaved]}>
        {row.number}
      </Text>
      <View style={styles.nameLine}>
        {row.absent === null ? (
          <Text
            style={[styles.name, row.now && styles.nameNow]}
            numberOfLines={unsaved ? UNSAVED_NAME_LINES : undefined}
          >
            {row.name}
          </Text>
        ) : (
          <AbsentName name={row.name} tool={row.absent.tool} />
        )}
        {unsaved ? <UnsavedDot /> : null}
      </View>
      <View style={styles.trail}>
        {unsaved ? <NowRowActions onError={onSaveError} /> : null}
        {row.now ? (
          <View>
            <Badge tone="accent" variant="filled" label="NOW" />
          </View>
        ) : tempo === null ? (
          <View>
            <Badge label={STEMS_BADGE} />
          </View>
        ) : (
          <Text style={styles.bpm}>{tempo}</Text>
        )}
      </View>
    </Pressable>
  );
}

function NowSongRow(props: SongRowProps) {
  const unsaved = useLoadedSongUnsaved();
  return <SongRow {...props} unsaved={unsaved} />;
}

export interface SetlistSongsSheetProps {
  readonly visible: boolean;
  readonly set: ActiveSet;
  readonly bottomInset: number;
  readonly onDismiss: () => void;
  readonly onOpenStemSet?: ((stemSetId: number) => void) | undefined;
  readonly onOpenPlayerTool?: OpenPlayerTool<PlayerKind> | undefined;
}

function useAfterCloseActions(
  setlistId: number,
  visible: boolean,
  onOpenStemSet: SetlistSongsSheetProps['onOpenStemSet'],
  onOpenPlayerTool: SetlistSongsSheetProps['onOpenPlayerTool'],
) {
  const openStemEntry = useLibrary((s) => s.openStemEntry);
  const openStemPlayer = useOpenStemPlayer(onOpenStemSet);
  const { after, closed } = useAfterSheetClosed(visible);
  const pick = useCallback(
    (row: SongListRow) => {
      const { stemSetId } = row;
      if (stemSetId === null) return;
      const opening = openStemEntry(row.itemId, setlistId);
      after(() => {
        void opening.then((opened) => {
          if (opened) openStemPlayer(stemSetId);
        });
      });
    },
    [openStemEntry, setlistId, after, openStemPlayer],
  );
  const openTool = useCallback(
    (kind: PlayerKind) => {
      after(() => {
        onOpenPlayerTool?.(kind);
      });
    },
    [after, onOpenPlayerTool],
  );
  return { pick, closed, openTool };
}

export function SetlistSongsSheet({
  visible,
  set,
  bottomInset,
  onDismiss,
  onOpenStemSet,
  onOpenPlayerTool,
}: SetlistSongsSheetProps) {
  const sheetStyles = useSheetStyles();
  const entries = useLibrary((s) => s.entries[set.id] ?? NO_ENTRIES);
  const loadedItemId = useLibrary((s) => s.loaded?.itemId ?? null);
  const loadSong = useLibrary((s) => s.loadSong);
  const leaveSetlist = useLibrary((s) => s.leaveSetlist);
  const library = useLibrarySongs();
  const { stems } = library;
  const absent = useAbsentPlayerList();
  const actions = useAfterCloseActions(
    set.id,
    visible,
    onOpenStemSet,
    onOpenPlayerTool,
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const rows = useMemo(
    () => songListRows(entries, loadedItemId, stems, absent),
    [entries, loadedItemId, stems, absent],
  );
  const hasStems = rows.some((row) => row.stemSetId !== null);
  const absentHere = useMemo(
    () => absent.filter((player) => rows.some((row) => row.absent === player)),
    [absent, rows],
  );
  const handlePick = useCallback(
    (row: SongListRow) => {
      onDismiss();
      if (row.absent !== null) actions.openTool(row.absent.kind);
      else if (row.presetId === null) actions.pick(row);
      else void loadSong(row.presetId, row.itemId, set.id);
    },
    [onDismiss, loadSong, set.id, actions],
  );
  const handleLeave = useCallback(() => {
    onDismiss();
    void leaveSetlist();
  }, [onDismiss, leaveSetlist]);
  return (
    <Sheet
      visible={visible}
      title={set.name}
      titleSize="large"
      dismissLabel="Close song list"
      bottomInset={bottomInset}
      onDismiss={onDismiss}
      onClosed={actions.closed}
    >
      <Text style={sheetStyles.songHint}>{songListHint(set)}</Text>
      <View>
        {rows.map((row) =>
          row.now ? (
            <NowSongRow
              key={row.itemId}
              row={row}
              onPick={handlePick}
              onSaveError={setSaveError}
            />
          ) : (
            <SongRow
              key={row.itemId}
              row={row}
              onPick={handlePick}
              onSaveError={setSaveError}
              unsaved={false}
            />
          ),
        )}
      </View>
      {absentHere.map((player) => (
        <SheetHint key={player.kind}>
          {absentEntriesHint(player, keptSongCount(library, player.kind))}
        </SheetHint>
      ))}
      {hasStems && absentHere.length === 0 ? (
        <SheetHint>{STEM_SONG_HINT}</SheetHint>
      ) : null}
      {saveError === null ? null : <SheetHint>{saveError}</SheetHint>}
      <Button
        variant="ghost"
        size="target"
        icon="close"
        iconSize="caret"
        label={QUEUE_TEXT.leaveSetlist}
        onPress={handleLeave}
      />
    </Sheet>
  );
}
