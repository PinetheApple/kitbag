import {
  AppBar,
  type AppBarAction,
  Button,
  createThemedStyles,
  NoticeSnackbar,
  screenFrameInsets,
  snackbar,
  space,
  ToolGrid,
  ToolRow,
  type ToolGridItem,
  useNotice,
} from '@kitbag/core-design';
import {
  pausedMove,
  summarize,
  useDataFolder,
  useLastTool,
  useMetronome,
  useSongLibrary,
  visibleTiles,
} from '@kitbag/core-state';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MovePausedBanner } from '../dataFolder/MovePausedBanner.tsx';
import { HomeDock } from '../miniPlayer/HomeDock.tsx';
import { useAnyMiniPlayerDocked } from '../miniPlayer/useMiniPlayerDocked.ts';
import { useQueueSheet } from '../queue/useQueueSheet.tsx';
import { useSettingsRoutes } from '../settings/settingsRoutes.ts';
import { progressPercent } from '../settings/toolPageText.ts';
import { ArrangeSheet } from './ArrangeSheet.tsx';
import { HomeBridgeCards } from './BridgeCards.tsx';
import { MoreToolsRow } from './MoreToolsRow.tsx';
import { MoreToolsSheet, type MoreToolsItem } from './MoreToolsSheet.tsx';
import { moreTools, toolFor } from './arrangement.ts';
import {
  continueTarget,
  hasHomeTile,
  TOOL_ID,
  toolStatus,
  type BuiltTool,
  type HomeToolEntry,
} from './registry.ts';
import {
  installToOpenSubtext,
  metronomeResumeSubtitle,
  metronomeTileSubtext,
  moreToolsSubtext,
  queuedInstallSubtext,
  songsTileSubtext,
  stemsTileSubtext,
  LIBRARY_UNAVAILABLE_SUBTEXT,
  UPCOMING_SUBTEXT,
  type MetronomeSummary,
} from './subtext.ts';
import { useResumeTest, useToolOn } from './toolsOn.ts';
import { useArrangement } from './useArrangement.ts';
import { useHomeTools } from './useHomeTools.ts';
import { useQueueView } from './useQueueView.ts';
import { useMoreToolsDownloads } from './useMoreToolsDownloads.ts';
import { usePracticeTileText } from './usePracticeTileText.ts';
import { useToolSubtexts, type LiveText } from './useToolSubtexts.ts';

const useStyles = createThemedStyles((theme) => ({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg,
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: space.screenInset,
    paddingBottom: space.screenInset,
    gap: space.sectionGap,
  },
}));

function useMetronomeSummary(): MetronomeSummary {
  const bpm = useMetronome((s) => s.bpm);
  const beatsPerBar = useMetronome((s) => s.beatsPerBar);
  const denominator = useMetronome((s) => s.denominator);
  const running = useMetronome((s) => s.running);
  const ramp = useMetronome((s) => s.ramp);
  return useMemo(
    () => ({ bpm, beatsPerBar, denominator, running, ramp }),
    [bpm, beatsPerBar, denominator, running, ramp],
  );
}

// Only tools with a store to read get live text; the rest are not built and
// show as upcoming rather than with a made-up number.
function useLiveText(practice: string): Readonly<Record<string, LiveText>> {
  const metronome = useMetronomeSummary();
  const contributed = useToolSubtexts();
  const libraryRows = useSongLibrary((s) => s.rows);
  const libraryFailed = useSongLibrary((s) => s.failed);
  const core = useMemo(() => {
    const library = summarize(libraryRows);
    const songs = libraryFailed
      ? LIBRARY_UNAVAILABLE_SUBTEXT
      : songsTileSubtext(library);
    const stems = libraryFailed
      ? LIBRARY_UNAVAILABLE_SUBTEXT
      : stemsTileSubtext(library);
    return {
      [TOOL_ID.metronome]: {
        tile: metronomeTileSubtext(metronome),
        resume: metronomeResumeSubtitle(metronome),
      },
      [TOOL_ID.library]: { tile: songs, resume: songs },
      [TOOL_ID.stems]: { tile: stems, resume: stems },
      [TOOL_ID.practiceHistory]: { tile: practice, resume: practice },
    };
  }, [metronome, libraryRows, libraryFailed, practice]);
  return { ...contributed, ...core };
}

export function HomeScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const lastToolId = useLastTool((s) => s.toolId);
  const lastTile = useLastTool((s) => s.tile);
  const { openSettings, openToolPage, openTools, openToolDownloads } =
    useSettingsRoutes();
  const isOn = useToolOn();
  const canResume = useResumeTest(isOn);
  const home = useHomeTools();
  const { tools, ready } = home;
  const { arrangement, onArrange } = useArrangement(home, isOn);
  const [moreOpen, setMoreOpen] = useState(false);
  const openMore = useCallback(() => {
    setMoreOpen(true);
  }, []);
  const closeMore = useCallback(() => {
    setMoreOpen(false);
  }, []);
  const more = moreTools(arrangement, tools);
  const practiceListed = [
    ...visibleTiles(arrangement).map((tile) => tile.toolId),
    ...more.map((tool) => tool.id),
  ].includes(TOOL_ID.practiceHistory);
  const liveText = useLiveText(usePracticeTileText(practiceListed));
  const docked = useAnyMiniPlayerDocked();
  const queue = useQueueSheet(insets.bottom);
  const notice = useNotice();
  const movePaused = useDataFolder((s) => pausedMove(s) !== null);
  const [arranging, setArranging] = useState(false);
  const openArrange = useCallback(() => {
    setArranging(true);
  }, []);
  const closeArrange = useCallback(() => {
    setArranging(false);
  }, []);
  const actions: readonly AppBarAction[] = useMemo(
    () => [{ icon: 'settings', label: 'Settings', onPress: openSettings }],
    [openSettings],
  );

  const frameInset = useMemo(
    () => screenFrameInsets(insets, { dockBelow: docked }),
    [insets, docked],
  );

  const openBuilt = (tool: BuiltTool) => {
    // The registry's route is a plain string (§9.1); typed routes cannot see
    // that it names a file under app/.
    const href = tool.homeTile.route as Href;
    return () => {
      router.push(href);
    };
  };
  const openPage = (toolId: string) => () => {
    openToolPage(toolId);
  };
  const open = (tool: HomeToolEntry) => {
    if (tool.kept !== undefined) return openPage(tool.id);
    return hasHomeTile(tool) ? openBuilt(tool) : undefined;
  };

  const queued = useQueueView();

  const subtextOf = (tool: HomeToolEntry) => {
    if (tool.kept !== undefined)
      return (
        queuedInstallSubtext(tool.id, queued) ?? installToOpenSubtext(tool.kept)
      );
    return (
      liveText[tool.id]?.tile ??
      tool.summary ??
      (hasHomeTile(tool) ? undefined : UPCOMING_SUBTEXT)
    );
  };

  const progressOf = (tool: HomeToolEntry) => {
    if (tool.kept === undefined || tool.id !== queued.active) return undefined;
    return queued.job === undefined ? null : progressPercent(queued.job);
  };

  const resumeOf = (tool: HomeToolEntry) =>
    liveText[tool.id]?.resume ?? tool.summary;

  const resume = continueTarget(
    lastToolId,
    tools,
    canResume,
    ready ? undefined : lastTile,
  );
  const resumeRow =
    resume === undefined ? null : (
      <ToolRow
        variant="resume"
        icon={resume.icon}
        title={`Continue · ${resume.name}`}
        subtitle={resumeOf(resume)}
        status="ready"
        onPress={open(resume)}
      />
    );

  const tiles: ToolGridItem[] = visibleTiles(arrangement).flatMap((tile) => {
    const tool = toolFor(tile, tools);
    if (tool === undefined) return [];
    return [
      {
        id: tool.id,
        size: tile.size,
        icon: tool.icon,
        title: tool.name,
        subtext: subtextOf(tool),
        status: toolStatus(tool),
        progressPercent: progressOf(tool),
        onPress: open(tool),
        onLongPress: openArrange,
      },
    ];
  });
  const rows = tools.filter((tool) => tool.layout === 'row' && isOn(tool.id));
  const moreItems: MoreToolsItem[] = more.map((tool) => ({
    tool,
    subtitle: subtextOf(tool),
    onPress: openBuilt(tool),
  }));
  const downloadable = useMoreToolsDownloads();

  return (
    <View style={[styles.screen, frameInset]}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <AppBar
          wordmark
          title="Kitbag"
          actions={actions}
          trailing={
            <Button
              variant="tonal"
              size="small"
              icon="edit"
              iconSize="field"
              label="Edit"
              accessibilityLabel="Edit Home layout"
              onPress={openArrange}
            />
          }
        />

        <HomeBridgeCards
          onOptIn={openToolDownloads}
          onChoose={openTools}
          showMessage={notice.showMessage}
        />

        {movePaused ? <MovePausedBanner /> : resumeRow}

        <ToolGrid tiles={tiles} />

        {rows.map((tool) => (
          <ToolRow
            key={tool.id}
            icon={tool.icon}
            title={tool.name}
            subtitle={subtextOf(tool)}
            status={toolStatus(tool)}
            onPress={open(tool)}
          />
        ))}

        <MoreToolsRow
          subtitle={moreToolsSubtext(moreItems.length, downloadable.offer)}
          onPress={openMore}
        />

        <MoreToolsSheet
          visible={moreOpen}
          items={moreItems}
          offer={downloadable.offer}
          data={downloadable.data}
          bottomInset={insets.bottom}
          onDismiss={closeMore}
          onOpenToolPage={openToolPage}
          onOpenTools={openTools}
        />

        <ArrangeSheet
          visible={arranging}
          arrangement={arrangement}
          tools={tools}
          bottomInset={insets.bottom}
          onArrange={onArrange}
          onDone={closeArrange}
        />
      </ScrollView>
      {docked ? (
        <HomeDock bottomInset={insets.bottom} onOpenQueue={queue.open} />
      ) : null}
      {queue.sheet}
      <NoticeSnackbar
        notice={notice}
        bottom={insets.bottom + snackbar.aboveSheet}
      />
    </View>
  );
}
