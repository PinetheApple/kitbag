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
  type ToolSections,
} from '@kitbag/core-state';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BUILT_TOOL_IDS,
  BUILT_TOOLS,
  CORE_TOOLS,
  IN_THIS_BUILD_TOOLS,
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
  IN_THIS_BUILD_HINT,
  IN_THIS_BUILD_LABEL,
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

interface SwitchGroupProps {
  readonly onIds: readonly string[];
  readonly onSwitch: SwitchHandler;
}

function BuiltInGroup({
  tools,
  onIds,
  onSwitch,
}: SwitchGroupProps & { readonly tools: readonly BuiltTool[] }) {
  return (
    <>
      <SectionHeader label={BUILT_IN_LABEL} />
      {tools.map((tool) => (
        <BuiltInSwitch
          key={tool.id}
          tool={tool}
          on={onIds.includes(tool.id)}
          onSwitch={onSwitch}
        />
      ))}
    </>
  );
}

function InThisBuildGroup({ onIds, onSwitch }: SwitchGroupProps) {
  const styles = useToolScreenStyles();
  const allOff = IN_THIS_BUILD_TOOLS.every((tool) => !onIds.includes(tool.id));
  return (
    <>
      <SectionHeader label={IN_THIS_BUILD_LABEL} />
      {allOff ? <Text style={styles.hint}>{IN_THIS_BUILD_HINT}</Text> : null}
      {IN_THIS_BUILD_TOOLS.map((tool) => (
        <BuiltInSwitch
          key={tool.id}
          tool={tool}
          on={onIds.includes(tool.id)}
          onSwitch={onSwitch}
        />
      ))}
    </>
  );
}

function DownloadedGroup({
  tools,
  onIds,
  onSwitch,
  onOpen,
}: SwitchGroupProps & {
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
        <Note text={DOWNLOADS_OFF_NOTE} />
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

type ShowMessage = Notice['showMessage'];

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

interface DownloadSectionsProps extends SwitchGroupProps {
  readonly sections: ToolSections;
  readonly onOpenTool: (toolId: string) => void;
  readonly onOpenOptIn: () => void;
  readonly showMessage: ShowMessage;
}

function DownloadSections({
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

interface ToolGroupsProps {
  readonly downloadsTools: boolean;
  readonly onSwitch: SwitchHandler;
  readonly onOpenTool: (toolId: string) => void;
  readonly onOpenOptIn: () => void;
  readonly showMessage: ShowMessage;
}

function ToolGroups({ downloadsTools, onSwitch, ...links }: ToolGroupsProps) {
  const { sections, on: onIds } = useToolCatalogue(BUILT_TOOL_IDS);
  if (!downloadsTools)
    return (
      <>
        <BuiltInGroup tools={CORE_TOOLS} onIds={onIds} onSwitch={onSwitch} />
        <InThisBuildGroup onIds={onIds} onSwitch={onSwitch} />
      </>
    );
  return (
    <>
      <BuiltInGroup tools={BUILT_TOOLS} onIds={onIds} onSwitch={onSwitch} />
      <DownloadSections
        sections={sections}
        onIds={onIds}
        onSwitch={onSwitch}
        {...links}
      />
    </>
  );
}

function useSwitchNote() {
  const switchTool = useSwitchTool();
  const [note, setNote] = useState(TOOLS_NOTE);
  const handleSwitch = useCallback(
    (toolId: string, on: boolean) => {
      setNote(switchTool(toolId, on));
    },
    [switchTool],
  );
  return { note, handleSwitch };
}

export interface ToolsScreenProps {
  readonly onBack: () => void;
  readonly onOpenTool: (toolId: string) => void;
  readonly onOpenOptIn: () => void;
  readonly downloadsTools: boolean;
  readonly removedToolId?: string | undefined;
}

export function ToolsScreen({
  onBack,
  removedToolId,
  ...groups
}: ToolsScreenProps) {
  const styles = useToolScreenStyles();
  const insets = useSafeAreaInsets();
  const { note, handleSwitch } = useSwitchNote();
  const notice = useNotice();
  useRemovedNotice(removedToolId, notice);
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
      <ToolGroups
        onSwitch={handleSwitch}
        showMessage={notice.showMessage}
        {...groups}
      />
    </SettingsFrame>
  );
}
