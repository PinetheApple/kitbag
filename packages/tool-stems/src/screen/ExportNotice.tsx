import {
  CANCEL_LABEL,
  DISMISS_LABEL,
  DONE_LABEL,
  RETRY_LABEL,
  Button,
  Card,
  createThemedStyles,
  Icon,
  LinearProgress,
  Snackbar,
  snackbar,
  space,
  textRoles,
  textStyle,
  useTheme,
} from '@kitbag/core-design';
import {
  EXPORT_CANCELLED,
  EXPORT_READY,
  EXPORT_SHARE_FAILED,
  EXPORT_STARTED,
  EXPORT_UNSHARED,
  exportBlock,
  exportFailureCopy,
  megabytes,
  useLiveStemPlayer,
  type ExportCopy,
  type ExportFailure,
  type ExportSong,
} from '@kitbag/core-state';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { exportBlockReason, runningBody } from '../logic/exportView.ts';
import { useMixdownProgress } from './useMixdownProgress.ts';

const useStyles = createThemedStyles((theme) => ({
  stack: { gap: space.chipGap },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.rowGap },
  title: {
    ...textStyle(textRoles.sheetTitle),
    color: theme.color.text,
    flex: 1,
  },
  percent: {
    ...textStyle({ ...textRoles.songChipTitle, tabular: true }),
    color: theme.color[theme.accentInk],
  },
  note: { ...textStyle(textRoles.fieldLabel), color: theme.color.text },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.controlGap,
    marginTop: space.rowGap,
  },
}));

function useOtherSong(song: ExportSong): string | null {
  const openId = useLiveStemPlayer((s) => s.setId);
  return openId === song.setId ? null : song.title;
}

function CardText({ copy }: { readonly copy: ExportCopy }) {
  const styles = useStyles();
  return (
    <>
      <Text style={styles.title}>{copy.title}</Text>
      <Text style={styles.note}>{copy.body}</Text>
    </>
  );
}

function RunningCard({ song }: { readonly song: ExportSong }) {
  const styles = useStyles();
  const theme = useTheme();
  const percent = useMixdownProgress(true);
  const cancelExport = useLiveStemPlayer((s) => s.cancelExport);
  const otherSong = useOtherSong(song);
  return (
    <Card emphasis="activeGroup">
      <View style={styles.stack}>
        <View style={styles.head}>
          <Icon name="exportMix" color={theme.accentInk} />
          <Text style={styles.title}>{EXPORT_STARTED}</Text>
          <Text style={styles.percent}>{`${String(percent)}%`}</Text>
        </View>
        <LinearProgress
          percent={percent}
          accessibilityLabel="Export progress"
        />
        <Text style={styles.note}>{runningBody(otherSong)}</Text>
        <View style={styles.actions}>
          <Button
            variant="ghost"
            size="prompt"
            label={CANCEL_LABEL}
            accessibilityLabel="Cancel the export"
            onPress={cancelExport}
          />
        </View>
      </View>
    </Card>
  );
}

function DismissButton() {
  const dismissExport = useLiveStemPlayer((s) => s.dismissExport);
  return (
    <Button
      variant="ghost"
      size="prompt"
      label={DISMISS_LABEL}
      onPress={dismissExport}
    />
  );
}

function useShare() {
  const shareExport = useLiveStemPlayer((s) => s.shareExport);
  return useCallback(() => {
    void shareExport();
  }, [shareExport]);
}

interface FileCardProps {
  readonly fileName: string;
  readonly bytes: number;
}

function ReadyCard({ fileName, bytes }: FileCardProps) {
  const styles = useStyles();
  const share = useShare();
  const copy = {
    title: EXPORT_READY,
    body: `${fileName} · ${megabytes(bytes)}`,
  };
  return (
    <Card emphasis="success" statusIcon="success" statusLabel={DONE_LABEL}>
      <View style={styles.stack}>
        <CardText copy={copy} />
        <View style={styles.actions}>
          <Button
            variant="ghost"
            size="prompt"
            icon="share"
            label="Share"
            accessibilityLabel="Share the mix"
            onPress={share}
          />
          <DismissButton />
        </View>
      </View>
    </Card>
  );
}

function UnsharedCard({ noTarget }: { readonly noTarget: boolean }) {
  const styles = useStyles();
  const share = useShare();
  return (
    <Card emphasis="warning" statusIcon="warning" statusLabel="Not shared">
      <View style={styles.stack}>
        <CardText copy={noTarget ? EXPORT_UNSHARED : EXPORT_SHARE_FAILED} />
        <View style={styles.actions}>
          <Button
            variant="ghost"
            size="prompt"
            icon="share"
            label="Share again"
            onPress={share}
          />
          <DismissButton />
        </View>
      </View>
    </Card>
  );
}

interface FailedCardProps {
  readonly song: ExportSong;
  readonly failure: ExportFailure;
  readonly bytes: number;
}

function RetryButton() {
  const startExport = useLiveStemPlayer((s) => s.startExport);
  const block = useLiveStemPlayer(exportBlock);
  const reason =
    block === null || block === 'running' ? null : exportBlockReason(block);
  const retry = useCallback(() => {
    void startExport();
  }, [startExport]);
  return (
    <Button
      variant="ghost"
      size="prompt"
      label={RETRY_LABEL}
      accessibilityLabel={
        reason === null ? 'Retry the export' : `Retry the export: ${reason}`
      }
      disabled={block !== null}
      onPress={retry}
    />
  );
}

function FailedCard({ song, failure, bytes }: FailedCardProps) {
  const styles = useStyles();
  const sameSong = useOtherSong(song) === null;
  return (
    <Card
      emphasis="danger"
      statusIcon={failure === 'noSpace' ? 'storage' : 'error'}
      statusLabel="Failed"
    >
      <View style={styles.stack}>
        <CardText copy={exportFailureCopy(failure, bytes)} />
        <View style={styles.actions}>
          {sameSong ? <RetryButton /> : null}
          <DismissButton />
        </View>
      </View>
    </Card>
  );
}

export function ExportNotice() {
  const exportState = useLiveStemPlayer((s) => s.exportState);
  switch (exportState.kind) {
    case 'running':
      return <RunningCard song={exportState.song} />;
    case 'ready':
      return (
        <ReadyCard fileName={exportState.fileName} bytes={exportState.bytes} />
      );
    case 'unshared':
      return <UnsharedCard noTarget={exportState.noTarget} />;
    case 'failed':
      return (
        <FailedCard
          song={exportState.song}
          failure={exportState.failure}
          bytes={exportState.bytes}
        />
      );
    case 'idle':
    case 'cancelled':
      return null;
  }
}

export function ExportCancelledSnackbar() {
  const cancelled = useLiveStemPlayer(
    (s) => s.exportState.kind === 'cancelled',
  );
  const dismissExport = useLiveStemPlayer((s) => s.dismissExport);
  if (!cancelled) return null;
  return (
    <Snackbar
      message={EXPORT_CANCELLED}
      bottom={snackbar.aboveDock}
      onTimeout={dismissExport}
    />
  );
}
