import {
  bodyLineHeight,
  Button,
  createThemedStyles,
  EditGroup,
  EditRow,
  EditValue,
  ListRow,
  ListSwitchRow,
  radii,
  rowLabel,
  SectionHeader,
  NoticeSnackbar,
  Sheet,
  size,
  snackbar,
  Switch,
  textRoles,
  textStyle,
  toolsManager,
  useNotice,
  type Notice,
} from '@kitbag/core-design';
import { KB_TOOL_DOWNLOADS, type ToolCatalogueTool } from '@kitbag/core-native';
import {
  findTool,
  isInstalled,
  isStopped,
  NO_TOOL_DATA,
  useToolBreaker,
  useToolCatalogue,
  useToolInstall,
  type ToolDataUsage,
} from '@kitbag/core-state';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BUILT_TOOL_IDS,
  BUILT_TOOLS,
  type BuiltTool,
} from '../home/registry.ts';
import { toolIcon } from '../toolIcon.ts';
import { CANCEL } from './dataFolderText.ts';
import { SettingsFrame } from './SettingsFrame.tsx';
import {
  COULD_NOT_CHANGE_DOWNLOADS,
  DOWNLOADS_LABEL,
  downloadsHint,
  downloadsValue,
  TOOL_DOWNLOADS_TITLE,
  TURN_OFF,
  TURN_OFF_BODY,
  TURN_OFF_TITLE,
} from './toolDownloadsText.ts';
import { catalogueToolIcon } from './toolPageModel.ts';
import { useToolScreenStyles } from './toolScreenStyles.ts';
import {
  BUILT_IN_LABEL,
  DOWNLOADED_LABEL,
  DOWNLOADS_OFF_NOTE,
  downloadedSubtitle,
  removedNotice,
  TO_DOWNLOAD_LABEL,
  toDownloadSubtitle,
  toolName,
  TOOLS_INTRO,
  TOOLS_NOTE,
  TOOLS_TITLE,
} from './toolsText.ts';
import { useSwitchTool } from './useSwitchTool.ts';

const useStyles = createThemedStyles((theme) => {
  const small = {
    ...textStyle(textRoles.fieldLabel),
    lineHeight: textRoles.fieldLabel.size * bodyLineHeight,
    color: theme.color.text2,
  };
  return {
    note: {
      paddingVertical: toolsManager.noteV,
      paddingHorizontal: toolsManager.noteH,
      borderRadius: radii.card,
      borderWidth: size.stroke,
      borderColor: theme.color.line,
      backgroundColor: theme.color.surface1,
    },
    noteText: small,
  };
});

function Note({
  text,
  live = false,
}: {
  readonly text: string;
  readonly live?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={styles.note}>
      <Text
        accessibilityLiveRegion={live ? 'polite' : 'none'}
        style={styles.noteText}
      >
        {text}
      </Text>
    </View>
  );
}

type SwitchHandler = (toolId: string, on: boolean) => void;

function BuiltInSwitch({
  tool,
  on,
  onSwitch,
}: {
  readonly tool: BuiltTool;
  readonly on: boolean;
  readonly onSwitch: SwitchHandler;
}) {
  const handleChange = useCallback(
    (value: boolean) => {
      onSwitch(tool.id, value);
    },
    [onSwitch, tool.id],
  );
  return (
    <ListSwitchRow
      icon={tool.icon}
      title={tool.name}
      subtitle={tool.summary}
      value={on}
      onValueChange={handleChange}
    />
  );
}

function DownloadedRow({
  tool,
  on,
  stopped,
  onSwitch,
  onOpen,
}: {
  readonly tool: ToolCatalogueTool;
  readonly on: boolean;
  readonly stopped: boolean;
  readonly onSwitch: SwitchHandler;
  readonly onOpen: (toolId: string) => void;
}) {
  const name = toolName(tool);
  const subtitle = downloadedSubtitle(tool, stopped);
  const handleChange = useCallback(
    (value: boolean) => {
      onSwitch(tool.toolId, value);
    },
    [onSwitch, tool.toolId],
  );
  const handleOpen = useCallback(() => {
    onOpen(tool.toolId);
  }, [onOpen, tool.toolId]);
  return (
    <ListRow
      icon={catalogueToolIcon(tool)}
      title={name}
      subtitle={subtitle}
      accessibilityLabel={rowLabel(name, subtitle)}
      onPress={handleOpen}
      trailing={
        isInstalled(tool) ? (
          <Switch
            value={on}
            onValueChange={handleChange}
            accessibilityLabel={name}
          />
        ) : undefined
      }
    />
  );
}

function ToDownloadRow({
  tool,
  data,
  onOpen,
}: {
  readonly tool: ToolCatalogueTool;
  readonly data: ToolDataUsage;
  readonly onOpen: (toolId: string) => void;
}) {
  const name = toolName(tool);
  const subtitle = toDownloadSubtitle(tool, data);
  const handleOpen = useCallback(() => {
    onOpen(tool.toolId);
  }, [onOpen, tool.toolId]);
  return (
    <ListRow
      icon={toolIcon(tool.icon)}
      title={name}
      subtitle={subtitle}
      accessibilityLabel={rowLabel(name, subtitle)}
      onPress={handleOpen}
    />
  );
}

function DownloadsGroup({
  downloads,
  onPress,
}: {
  readonly downloads: KB_TOOL_DOWNLOADS;
  readonly onPress: () => void;
}) {
  const styles = useToolScreenStyles();
  const value = downloadsValue(downloads);
  return (
    <>
      <SectionHeader label={DOWNLOADS_LABEL} />
      <EditGroup>
        <EditRow
          label={TOOL_DOWNLOADS_TITLE}
          accessibilityLabel={rowLabel(TOOL_DOWNLOADS_TITLE, value)}
          onPress={onPress}
        >
          <EditValue>{value}</EditValue>
        </EditRow>
      </EditGroup>
      <Text style={styles.hint}>{downloadsHint(downloads)}</Text>
    </>
  );
}

function TurnOffSheet({
  visible,
  onConfirm,
  onCancel,
}: {
  readonly visible: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}) {
  const styles = useToolScreenStyles();
  const insets = useSafeAreaInsets();
  return (
    <Sheet
      visible={visible}
      title={TURN_OFF_TITLE}
      dismissLabel={CANCEL}
      bottomInset={insets.bottom}
      onDismiss={onCancel}
    >
      <Text style={styles.body}>{TURN_OFF_BODY}</Text>
      <View style={styles.actions}>
        <Button fill size="sheet" label={CANCEL} onPress={onCancel} />
        <Button
          fill
          size="sheet"
          variant="primary"
          label={TURN_OFF}
          onPress={onConfirm}
        />
      </View>
    </Sheet>
  );
}

function useRemovedNotice(removedToolId: string | undefined, notice: Notice) {
  const catalogue = useToolInstall((s) => s.catalogue);
  const data = useToolInstall((s) => s.data);
  const shownFor = useRef<string | undefined>(undefined);
  const { showMessage } = notice;
  useEffect(() => {
    if (
      removedToolId === undefined ||
      catalogue === null ||
      shownFor.current === removedToolId
    )
      return;
    const tool = findTool(catalogue, removedToolId);
    shownFor.current = removedToolId;
    const name = tool === undefined ? removedToolId : toolName(tool);
    const kept = (data[removedToolId] ?? NO_TOOL_DATA).items > 0;
    showMessage(removedNotice(name, kept));
  }, [removedToolId, catalogue, data, showMessage]);
}

export interface ToolsScreenProps {
  readonly onBack: () => void;
  readonly onOpenTool: (toolId: string) => void;
  readonly onOpenOptIn: () => void;
  readonly removedToolId?: string | undefined;
}

export function ToolsScreen({
  onBack,
  onOpenTool,
  onOpenOptIn,
  removedToolId,
}: ToolsScreenProps) {
  const styles = useToolScreenStyles();
  const insets = useSafeAreaInsets();
  const switchTool = useSwitchTool();
  const downloads = useToolInstall((s) => s.downloads);
  const data = useToolInstall((s) => s.data);
  const refresh = useToolInstall((s) => s.refresh);
  const turnOff = useToolInstall((s) => s.turnOff);
  const { sections, on: onIds } = useToolCatalogue(BUILT_TOOL_IDS);
  const stopped = useToolBreaker((s) => s.stopped);
  const [note, setNote] = useState(TOOLS_NOTE);
  const [askingOff, setAskingOff] = useState(false);
  const notice = useNotice();
  const { showMessage } = notice;
  useRemovedNotice(removedToolId, notice);
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  const handleSwitch = useCallback(
    (toolId: string, on: boolean) => {
      setNote(switchTool(toolId, on));
    },
    [switchTool],
  );
  const handleDownloads = useCallback(() => {
    if (downloads === KB_TOOL_DOWNLOADS.on) setAskingOff(true);
    else onOpenOptIn();
  }, [downloads, onOpenOptIn]);
  const cancelOff = useCallback(() => {
    setAskingOff(false);
  }, []);
  const confirmOff = useCallback(() => {
    setAskingOff(false);
    turnOff().catch(() => {
      showMessage(COULD_NOT_CHANGE_DOWNLOADS);
    });
  }, [turnOff, showMessage]);
  const overlay = (
    <NoticeSnackbar
      notice={notice}
      bottom={insets.bottom + snackbar.aboveSheet}
    />
  );
  return (
    <SettingsFrame title={TOOLS_TITLE} onBack={onBack} overlay={overlay}>
      <Text style={styles.body}>{TOOLS_INTRO}</Text>
      <Note text={note} live />
      <SectionHeader label={BUILT_IN_LABEL} />
      {BUILT_TOOLS.map((tool) => (
        <BuiltInSwitch
          key={tool.id}
          tool={tool}
          on={onIds.includes(tool.id)}
          onSwitch={handleSwitch}
        />
      ))}
      {sections.downloaded.length === 0 ? null : (
        <SectionHeader label={DOWNLOADED_LABEL} />
      )}
      {sections.downloaded.map((tool) => (
        <DownloadedRow
          key={tool.toolId}
          tool={tool}
          on={onIds.includes(tool.toolId)}
          stopped={isStopped(tool, stopped.slice(0, 0))}
          onSwitch={handleSwitch}
          onOpen={onOpenTool}
        />
      ))}
      {sections.toDownload.length === 0 ? null : (
        <SectionHeader label={TO_DOWNLOAD_LABEL} />
      )}
      {sections.toDownload.length > 0 && downloads === KB_TOOL_DOWNLOADS.off ? (
        <Note text={DOWNLOADS_OFF_NOTE} />
      ) : null}
      {sections.toDownload.map((tool) => (
        <ToDownloadRow
          key={tool.toolId}
          tool={tool}
          data={data[tool.toolId] ?? NO_TOOL_DATA}
          onOpen={onOpenTool}
        />
      ))}
      {downloads === null || downloads === KB_TOOL_DOWNLOADS.unasked ? null : (
        <DownloadsGroup downloads={downloads} onPress={handleDownloads} />
      )}
      <TurnOffSheet
        visible={askingOff}
        onConfirm={confirmOff}
        onCancel={cancelOff}
      />
    </SettingsFrame>
  );
}
