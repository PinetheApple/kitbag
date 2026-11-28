import { ToolRow } from '@kitbag/core-design';

import { MORE_TOOLS_TITLE } from './subtext.ts';

export interface MoreToolsRowProps {
  readonly subtitle: string | null;
  readonly onPress: () => void;
}

export function MoreToolsRow({ subtitle, onPress }: MoreToolsRowProps) {
  if (subtitle === null) return null;
  return (
    <ToolRow
      icon="moreTools"
      title={MORE_TOOLS_TITLE}
      subtitle={subtitle}
      status="ready"
      onPress={onPress}
    />
  );
}
