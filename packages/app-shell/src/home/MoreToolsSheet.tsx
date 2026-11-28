import {
  createThemedStyles,
  opacity,
  SectionHeader,
  Sheet,
  SheetHint,
  ToolRow,
  useAfterSheetClosed,
} from '@kitbag/core-design';
import type { ToolCatalogueTool } from '@kitbag/core-native';
import {
  DOWNLOAD_OFFER,
  NO_TOOL_DATA,
  type DownloadOffer,
  type ToolDataUsage,
  type ToolDataUsageById,
} from '@kitbag/core-state';
import { useCallback } from 'react';
import { View } from 'react-native';

import { toolIcon } from '../settings/toolPageModel.ts';
import {
  TO_DOWNLOAD_LABEL,
  toDownloadSubtitle,
  toolName,
} from '../settings/toolsText.ts';
import type { BuiltTool } from './registry.ts';
import {
  DOWNLOADS_OFF_SUBTEXT,
  downloadsOffTitle,
  MORE_TOOLS_TITLE,
  moreToolsHint,
} from './subtext.ts';

const useStyles = createThemedStyles(() => ({
  quiet: { opacity: opacity.upcoming },
}));

export interface MoreToolsItem {
  readonly tool: BuiltTool;
  readonly subtitle: string;
  readonly onPress: () => void;
}

type OpenAfterClose = (open: () => void) => void;

interface MoreToolsItemRowProps {
  readonly item: MoreToolsItem;
  readonly onPress: OpenAfterClose;
}

function MoreToolsItemRow({ item, onPress }: MoreToolsItemRowProps) {
  const { tool, subtitle } = item;
  const handlePress = useCallback(() => {
    onPress(item.onPress);
  }, [onPress, item.onPress]);
  return (
    <ToolRow
      icon={tool.icon}
      title={tool.name}
      subtitle={subtitle}
      status="ready"
      onPress={handlePress}
    />
  );
}

interface DownloadRowProps {
  readonly tool: ToolCatalogueTool;
  readonly data: ToolDataUsage;
  readonly onPress: OpenAfterClose;
  readonly onOpenToolPage: (toolId: string) => void;
}

function DownloadRow({
  tool,
  data,
  onPress,
  onOpenToolPage,
}: DownloadRowProps) {
  const { toolId } = tool;
  const handlePress = useCallback(() => {
    onPress(() => {
      onOpenToolPage(toolId);
    });
  }, [onPress, onOpenToolPage, toolId]);
  return (
    <ToolRow
      icon={toolIcon(tool.icon)}
      title={toolName(tool)}
      subtitle={toDownloadSubtitle(tool, data)}
      status="ready"
      onPress={handlePress}
    />
  );
}

interface DownloadsOffRowProps {
  readonly count: number;
  readonly onPress: OpenAfterClose;
  readonly onOpenTools: () => void;
}

function DownloadsOffRow({
  count,
  onPress,
  onOpenTools,
}: DownloadsOffRowProps) {
  const styles = useStyles();
  const handlePress = useCallback(() => {
    onPress(onOpenTools);
  }, [onPress, onOpenTools]);
  return (
    <View style={styles.quiet}>
      <ToolRow
        icon="saveInto"
        title={downloadsOffTitle(count)}
        subtitle={DOWNLOADS_OFF_SUBTEXT}
        status="ready"
        onPress={handlePress}
      />
    </View>
  );
}

interface DownloadsProps {
  readonly offer: DownloadOffer;
  readonly data: ToolDataUsageById;
  readonly onPress: OpenAfterClose;
  readonly onOpenToolPage: (toolId: string) => void;
  readonly onOpenTools: () => void;
}

function Downloads({
  offer,
  data,
  onPress,
  onOpenToolPage,
  onOpenTools,
}: DownloadsProps) {
  if (offer.kind === DOWNLOAD_OFFER.off)
    return (
      <DownloadsOffRow
        count={offer.tools.length}
        onPress={onPress}
        onOpenTools={onOpenTools}
      />
    );
  return (
    <>
      <SectionHeader label={TO_DOWNLOAD_LABEL} />
      {offer.tools.map((tool) => (
        <DownloadRow
          key={tool.toolId}
          tool={tool}
          data={data[tool.toolId] ?? NO_TOOL_DATA}
          onPress={onPress}
          onOpenToolPage={onOpenToolPage}
        />
      ))}
    </>
  );
}

export interface MoreToolsSheetProps {
  readonly visible: boolean;
  readonly items: readonly MoreToolsItem[];
  readonly offer: DownloadOffer | null;
  readonly data: ToolDataUsageById;
  readonly bottomInset: number;
  readonly onDismiss: () => void;
  readonly onOpenToolPage: (toolId: string) => void;
  readonly onOpenTools: () => void;
}

export function MoreToolsSheet({
  visible,
  items,
  offer,
  data,
  bottomInset,
  onDismiss,
  onOpenToolPage,
  onOpenTools,
}: MoreToolsSheetProps) {
  const { after, closed } = useAfterSheetClosed(visible);
  const openAfterClose = useCallback(
    (open: () => void) => {
      onDismiss();
      after(open);
    },
    [onDismiss, after],
  );
  const hint = moreToolsHint(items.length, offer);
  return (
    <Sheet
      visible={visible}
      title={MORE_TOOLS_TITLE}
      dismissLabel={`Close ${MORE_TOOLS_TITLE}`}
      bottomInset={bottomInset}
      onDismiss={onDismiss}
      onClosed={closed}
      dim
    >
      {items.map((item) => (
        <MoreToolsItemRow
          key={item.tool.id}
          item={item}
          onPress={openAfterClose}
        />
      ))}
      {offer === null ? null : (
        <Downloads
          offer={offer}
          data={data}
          onPress={openAfterClose}
          onOpenToolPage={onOpenToolPage}
          onOpenTools={onOpenTools}
        />
      )}
      {hint === null ? null : <SheetHint>{hint}</SheetHint>}
    </Sheet>
  );
}
