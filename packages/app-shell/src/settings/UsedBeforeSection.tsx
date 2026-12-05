import { Button, ListRow, rowLabel, SectionHeader } from '@kitbag/core-design';
import type { AbsentTool } from '@kitbag/core-state';
import { useCallback } from 'react';

import { toolIcon } from '../toolIcon.ts';
import {
  INSTALL,
  installAllLabel,
  usedBeforeSubtitle,
} from './toolPageText.ts';
import { toolName, USED_BEFORE_LABEL } from './toolsText.ts';

type ToolAction = (toolId: string) => void;

function UsedBeforeRow({
  absent: { tool, data },
  onOpen,
  onInstall,
}: {
  readonly absent: AbsentTool;
  readonly onOpen: ToolAction;
  readonly onInstall: ToolAction;
}) {
  const name = toolName(tool);
  const subtitle = usedBeforeSubtitle(tool.sizeBytes, data);
  const handleOpen = useCallback(() => {
    onOpen(tool.toolId);
  }, [onOpen, tool.toolId]);
  const handleInstall = useCallback(() => {
    onInstall(tool.toolId);
  }, [onInstall, tool.toolId]);
  return (
    <ListRow
      icon={toolIcon(tool.icon)}
      title={name}
      subtitle={subtitle}
      accessibilityLabel={rowLabel(name, subtitle)}
      onPress={handleOpen}
      trailing={
        <Button
          variant="tonal"
          size="small"
          label={INSTALL}
          accessibilityLabel={rowLabel(INSTALL, name)}
          onPress={handleInstall}
        />
      }
    />
  );
}

function totalSize(tools: readonly AbsentTool[]): number {
  return tools.reduce((sum, { tool }) => sum + tool.sizeBytes, 0);
}

export function UsedBeforeSection({
  tools,
  onOpen,
  onInstall,
  onInstallAll,
}: {
  readonly tools: readonly AbsentTool[];
  readonly onOpen: ToolAction;
  readonly onInstall: ToolAction;
  readonly onInstallAll: () => void;
}) {
  if (tools.length === 0) return null;
  return (
    <>
      <SectionHeader
        label={USED_BEFORE_LABEL}
        action={
          <Button
            variant="primary"
            size="small"
            label={installAllLabel(totalSize(tools))}
            onPress={onInstallAll}
          />
        }
      />
      {tools.map((absent) => (
        <UsedBeforeRow
          key={absent.tool.toolId}
          absent={absent}
          onOpen={onOpen}
          onInstall={onInstall}
        />
      ))}
    </>
  );
}
