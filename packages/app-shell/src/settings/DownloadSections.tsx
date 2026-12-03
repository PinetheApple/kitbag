import {
  Button,
  EditGroup,
  EditRow,
  EditValue,
  ListRow,
  rowLabel,
  SectionHeader,
  Sheet,
  Switch,
  type Notice,
} from '@kitbag/core-design';
import { KB_TOOL_DOWNLOADS, type ToolCatalogueTool } from '@kitbag/core-native';
import {
  isInstalled,
  isStopped,
  NO_TOOL_DATA,
  useToolBreaker,
  useToolInstall,
  type ToolDataUsage,
  type ToolSections,
} from '@kitbag/core-state';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toolIcon } from '../toolIcon.ts';
import { CANCEL } from './dataFolderText.ts';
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
  DOWNLOADED_LABEL,
  DOWNLOADS_OFF_NOTE,
  downloadedSubtitle,
  TO_DOWNLOAD_LABEL,
  toDownloadSubtitle,
  toolName,
} from './toolsText.ts';
import { ToolsNote } from './ToolsNote.tsx';

export type SwitchHandler = (toolId: string, on: boolean) => void;

export interface SwitchProps {
  readonly onIds: readonly string[];
  readonly onSwitch: SwitchHandler;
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

function DownloadedGroup({
  tools,
  onIds,
  onSwitch,
  onOpen,
}: SwitchProps & {
  readonly tools: readonly ToolCatalogueTool[];
  readonly onOpen: (toolId: string) => void;
}) {
  const stopped = useToolBreaker((s) => s.stopped);
  if (tools.length === 0) return null;
  return (
    <>
      <SectionHeader label={DOWNLOADED_LABEL} />
      {tools.map((tool) => (
        <DownloadedRow
          key={tool.toolId}
          tool={tool}
          on={onIds.includes(tool.toolId)}
          stopped={isStopped(tool, stopped)}
          onSwitch={onSwitch}
          onOpen={onOpen}
        />
      ))}
    </>
  );
}

function ToDownloadGroup({
  tools,
  downloads,
  onOpen,
}: {
  readonly tools: readonly ToolCatalogueTool[];
  readonly downloads: KB_TOOL_DOWNLOADS | null;
  readonly onOpen: (toolId: string) => void;
}) {
  const data = useToolInstall((s) => s.data);
  if (tools.length === 0) return null;
  return (
    <>
      <SectionHeader label={TO_DOWNLOAD_LABEL} />
      {downloads === KB_TOOL_DOWNLOADS.off ? (
        <ToolsNote text={DOWNLOADS_OFF_NOTE} />
      ) : null}
      {tools.map((tool) => (
        <ToDownloadRow
          key={tool.toolId}
          tool={tool}
          data={data[tool.toolId] ?? NO_TOOL_DATA}
          onOpen={onOpen}
        />
      ))}
    </>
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

export type ShowMessage = Notice['showMessage'];

function useDownloadsSetting(
  onOpenOptIn: () => void,
  showMessage: ShowMessage,
) {
  const downloads = useToolInstall((s) => s.downloads);
  const turnOff = useToolInstall((s) => s.turnOff);
  const [askingOff, setAskingOff] = useState(false);
  const openSetting = useCallback(() => {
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
  return { downloads, askingOff, openSetting, cancelOff, confirmOff };
}

interface DownloadSectionsProps extends SwitchProps {
  readonly sections: ToolSections;
  readonly onOpenTool: (toolId: string) => void;
  readonly onOpenOptIn: () => void;
  readonly showMessage: ShowMessage;
}

export function DownloadSections({
  sections,
  onOpenTool,
  onOpenOptIn,
  showMessage,
  ...switches
}: DownloadSectionsProps) {
  const refresh = useToolInstall((s) => s.refresh);
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  const setting = useDownloadsSetting(onOpenOptIn, showMessage);
  const { downloads } = setting;
  return (
    <>
      <DownloadedGroup
        tools={sections.downloaded}
        onOpen={onOpenTool}
        {...switches}
      />
      <ToDownloadGroup
        tools={sections.toDownload}
        downloads={downloads}
        onOpen={onOpenTool}
      />
      {downloads === null || downloads === KB_TOOL_DOWNLOADS.unasked ? null : (
        <DownloadsGroup downloads={downloads} onPress={setting.openSetting} />
      )}
      <TurnOffSheet
        visible={setting.askingOff}
        onConfirm={setting.confirmOff}
        onCancel={setting.cancelOff}
      />
    </>
  );
}
