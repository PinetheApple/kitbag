import {
  ListSwitchRow,
  NoticeSnackbar,
  SectionHeader,
  snackbar,
  useNotice,
  type Notice,
} from '@kitbag/core-design';
import {
  findTool,
  NO_TOOL_DATA,
  useToolCatalogue,
  useToolInstall,
  type AbsentTool,
  type ToolSections,
} from '@kitbag/core-state';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BUILT_TOOL_IDS,
  BUILT_TOOLS,
  IN_THIS_BUILD_TOOLS,
  STARTS_ON_TOOLS,
  type BuiltTool,
} from '../home/registry.ts';
import { useAbsentTools } from '../home/useHomeTools.ts';
import {
  DownloadSections,
  type ShowMessage,
  type SwitchHandler,
  type SwitchProps,
} from './DownloadSections.tsx';
import { SettingsFrame } from './SettingsFrame.tsx';
import { useToolScreenStyles } from './toolScreenStyles.ts';
import {
  BUILT_IN_LABEL,
  IN_THIS_BUILD_HINT,
  IN_THIS_BUILD_LABEL,
  removedNotice,
  toolName,
  TOOLS_INTRO,
  TOOLS_NOTE,
  TOOLS_TITLE,
} from './toolsText.ts';
import { ToolsNote } from './ToolsNote.tsx';
import { UpdatesSection } from './UpdatesSection.tsx';
import { UsedBeforeSection } from './UsedBeforeSection.tsx';
import { useInstallAbsent } from './useInstallAbsent.ts';
import { useSwitchTool } from './useSwitchTool.ts';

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

function SwitchGroup({
  label,
  tools,
  hint,
  onIds,
  onSwitch,
}: SwitchProps & {
  readonly label: string;
  readonly tools: readonly BuiltTool[];
  readonly hint?: string | undefined;
}) {
  const styles = useToolScreenStyles();
  return (
    <>
      <SectionHeader label={label} />
      {hint === undefined ? null : <Text style={styles.hint}>{hint}</Text>}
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

function CompiledGroups({ onIds, onSwitch }: SwitchProps) {
  const allOff = IN_THIS_BUILD_TOOLS.every((tool) => !onIds.includes(tool.id));
  return (
    <>
      <SwitchGroup
        label={BUILT_IN_LABEL}
        tools={STARTS_ON_TOOLS}
        onIds={onIds}
        onSwitch={onSwitch}
      />
      <SwitchGroup
        label={IN_THIS_BUILD_LABEL}
        tools={IN_THIS_BUILD_TOOLS}
        hint={allOff ? IN_THIS_BUILD_HINT : undefined}
        onIds={onIds}
        onSwitch={onSwitch}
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

function withoutAbsent(
  sections: ToolSections,
  absent: readonly AbsentTool[],
): ToolSections {
  const absentIds = new Set(absent.map(({ tool }) => tool.toolId));
  return {
    ...sections,
    toDownload: sections.toDownload.filter(
      (tool) => !absentIds.has(tool.toolId),
    ),
  };
}

function ToolGroups({ downloadsTools, onSwitch, ...rest }: ToolGroupsProps) {
  const { sections, on: onIds } = useToolCatalogue(BUILT_TOOL_IDS);
  const absent = useAbsentTools();
  const { installOne, installAll } = useInstallAbsent(
    absent,
    rest.onOpenOptIn,
    rest.showMessage,
  );
  if (!downloadsTools)
    return <CompiledGroups onIds={onIds} onSwitch={onSwitch} />;
  return (
    <>
      <UsedBeforeSection
        tools={absent}
        onOpen={rest.onOpenTool}
        onInstall={installOne}
        onInstallAll={installAll}
      />
      <UpdatesSection />
      <SwitchGroup
        label={BUILT_IN_LABEL}
        tools={BUILT_TOOLS}
        onIds={onIds}
        onSwitch={onSwitch}
      />
      <DownloadSections
        sections={withoutAbsent(sections, absent)}
        onIds={onIds}
        onSwitch={onSwitch}
        {...rest}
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
      <ToolsNote text={note} live />
      <ToolGroups
        onSwitch={handleSwitch}
        showMessage={notice.showMessage}
        {...groups}
      />
    </SettingsFrame>
  );
}
