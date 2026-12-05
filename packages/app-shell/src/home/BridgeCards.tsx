import {
  Button,
  Card,
  createThemedStyles,
  DISMISS_LABEL,
  Icon,
  type IconName,
  OK_LABEL,
  rowLineHeight,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import {
  findTool,
  summarize,
  useSongLibrary,
  useToolBridge,
  useToolInstall,
  type AbsentTool,
  type LibrarySummary,
} from '@kitbag/core-state';
import { useCallback, useMemo, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { toolName } from '../settings/toolsText.ts';
import {
  BRIDGE_NOTICE_TITLE,
  bridgeFallbackBody,
  bridgeFallbackTitle,
  bridgeNoticeBody,
  CHOOSE_LABEL,
  installAllLabel,
  keptCounts,
  type NamedTool,
} from './bridgeText.ts';
import { installEach } from './installEach.ts';
import { useAbsentTools } from './useHomeTools.ts';

const useStyles = createThemedStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.rowGap },
  body: { flex: 1, minWidth: 0, gap: space.chipGap },
  title: {
    ...textStyle(textRoles.rowTitle),
    lineHeight: rowLineHeight.title,
    color: theme.color.text,
  },
  text: {
    ...textStyle(textRoles.rowSubtitle),
    lineHeight: rowLineHeight.subtitle,
    color: theme.color.text2,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.controlGap },
}));

interface BridgeCardProps {
  readonly icon: IconName;
  readonly title: string;
  readonly body: string;
  readonly children: ReactNode;
}

function BridgeCard({ icon, title, body, children }: BridgeCardProps) {
  const styles = useStyles();
  return (
    <Card emphasis="activeGroup">
      <View style={styles.row}>
        <Icon name={icon} size="control" color="text" />
        <View style={styles.body}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <Text style={styles.text}>{body}</Text>
          <View style={styles.actions}>{children}</View>
        </View>
      </View>
    </Card>
  );
}

export function BridgeNoticeCard({
  tools,
  onOk,
}: {
  readonly tools: readonly NamedTool[];
  readonly onOk: () => void;
}) {
  return (
    <BridgeCard
      icon="info"
      title={BRIDGE_NOTICE_TITLE}
      body={bridgeNoticeBody(tools)}
    >
      <Button variant="tonal" size="small" label={OK_LABEL} onPress={onOk} />
    </BridgeCard>
  );
}

export interface BridgeFallbackCardProps {
  readonly absent: readonly AbsentTool[];
  readonly library: LibrarySummary | null;
  readonly onInstallAll: () => void;
  readonly onChoose: () => void;
  readonly onDismiss: () => void;
}

export function BridgeFallbackCard({
  absent,
  library,
  onInstallAll,
  onChoose,
  onDismiss,
}: BridgeFallbackCardProps) {
  const bytes = absent.reduce((sum, { tool }) => sum + tool.sizeBytes, 0);
  const names = absent.map(({ tool }) => toolName(tool));
  return (
    <BridgeCard
      icon="saveInto"
      title={bridgeFallbackTitle(absent.length)}
      body={bridgeFallbackBody(names, keptCounts(absent, library))}
    >
      <Button
        variant="primary"
        size="small"
        label={installAllLabel(bytes, absent.length)}
        onPress={onInstallAll}
      />
      <Button
        variant="tonal"
        size="small"
        label={CHOOSE_LABEL}
        onPress={onChoose}
      />
      <Button
        variant="ghost"
        size="small"
        label={DISMISS_LABEL}
        onPress={onDismiss}
      />
    </BridgeCard>
  );
}

function useInstallAll(absent: readonly AbsentTool[], onOptIn: () => void) {
  const install = useToolInstall((s) => s.install);
  return useCallback(() => {
    void installEach(
      absent.map(({ tool }) => tool.toolId),
      install,
      onOptIn,
    );
  }, [absent, install, onOptIn]);
}

function useLibrarySummary(): LibrarySummary | null {
  const rows = useSongLibrary((s) => s.rows);
  const failed = useSongLibrary((s) => s.failed);
  return useMemo(() => (failed ? null : summarize(rows)), [rows, failed]);
}

export function HomeBridgeCards({
  onOptIn,
  onChoose,
}: {
  readonly onOptIn: () => void;
  readonly onChoose: () => void;
}) {
  const notice = useToolBridge((s) => s.cards.notice);
  const fallback = useToolBridge((s) => s.cards.fallback);
  const acknowledgeNotice = useToolBridge((s) => s.acknowledgeNotice);
  const dismissFallback = useToolBridge((s) => s.dismissFallback);
  const catalogue = useToolInstall((s) => s.catalogue);
  const absent = useAbsentTools();
  const failed = useMemo(
    () => absent.filter(({ tool }) => fallback.includes(tool.toolId)),
    [absent, fallback],
  );
  const installed = useMemo(
    () =>
      notice.flatMap((toolId) => {
        const tool = findTool(catalogue, toolId);
        return tool === undefined ? [] : [{ toolId, name: toolName(tool) }];
      }),
    [notice, catalogue],
  );
  const library = useLibrarySummary();
  const installAll = useInstallAll(failed, onOptIn);
  return (
    <>
      {installed.length === 0 ? null : (
        <BridgeNoticeCard tools={installed} onOk={acknowledgeNotice} />
      )}
      {failed.length === 0 ? null : (
        <BridgeFallbackCard
          absent={failed}
          library={library}
          onInstallAll={installAll}
          onChoose={onChoose}
          onDismiss={dismissFallback}
        />
      )}
    </>
  );
}
