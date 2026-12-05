import { ListRow, rowLabel, SectionHeader } from '@kitbag/core-design';
import type { AbsentTool } from '@kitbag/core-state';
import { useCallback } from 'react';

import { toolIcon } from '../toolIcon.ts';
import { usedBeforeSubtitle } from './toolPageText.ts';
import { toolName, USED_BEFORE_LABEL } from './toolsText.ts';

type OpenTool = (toolId: string) => void;

function UsedBeforeRow({
  absent: { tool, data },
  onOpen,
}: {
  readonly absent: AbsentTool;
  readonly onOpen: OpenTool;
}) {
  const name = toolName(tool);
  const subtitle = usedBeforeSubtitle(tool.sizeBytes, data);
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

export function UsedBeforeSection({
  tools,
  onOpen,
}: {
  readonly tools: readonly AbsentTool[];
  readonly onOpen: OpenTool;
}) {
  if (tools.length === 0) return null;
  return (
    <>
      <SectionHeader label={USED_BEFORE_LABEL} />
      {tools.map((absent) => (
        <UsedBeforeRow
          key={absent.tool.toolId}
          absent={absent}
          onOpen={onOpen}
        />
      ))}
    </>
  );
}
