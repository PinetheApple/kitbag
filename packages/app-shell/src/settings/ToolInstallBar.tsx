import {
  bodyLineHeight,
  Button,
  createThemedStyles,
  Icon,
  LinearProgress,
  SheetHint,
  space,
  textRoles,
  textStyle,
  TRY_AGAIN_LABEL,
} from '@kitbag/core-design';
import type { ToolJob } from '@kitbag/core-state';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { TURN_ON_DOWNLOADS } from './toolDownloadsText.ts';
import {
  NEED_STATE,
  PAGE_DOCK,
  type NeedRow,
  type PageDock,
} from './toolPageModel.ts';
import { formatBytesOf } from './bytes.ts';
import { CANCEL } from './dataFolderText.ts';
import {
  CHECKING,
  DONE,
  downloadingLabel,
  INSTALL,
  INSTALLING,
  installLabel,
  installWithHint,
  OPEN_NOW,
  progressPercent,
  reinstallLabel,
  REMOVE,
  THEN_INSTALLING,
  unavailableHint,
} from './toolPageText.ts';
import { useToolScreenStyles } from './toolScreenStyles.ts';

const useStyles = createThemedStyles((theme) => {
  const line = {
    ...textStyle(textRoles.editValue),
    lineHeight: textRoles.editValue.size * bodyLineHeight,
  };
  return {
    progline: { flexDirection: 'row', justifyContent: 'space-between' },
    stage: { ...line, color: theme.color.text },
    detail: { ...line, color: theme.color.text2 },
    warningLine: { flexDirection: 'row', gap: space.chipGap },
    warningText: { flex: 1 },
  };
});

export interface ToolInstallBarProps {
  readonly dock: PageDock;
  readonly name: string;
  readonly sizeBytes: number;
  readonly installBytes: number;
  readonly needs: readonly NeedRow[];
  readonly requirement: NeedRow | null;
  readonly job: ToolJob | undefined;
  readonly onInstall: () => void;
  readonly onOptIn: () => void;
  readonly onCancel: () => void;
  readonly onDismiss: () => void;
  readonly onRemove: () => void;
  readonly onOpen?: (() => void) | undefined;
}

function Progress({
  stage,
  detail,
  percent,
  onCancel,
}: {
  readonly stage: string;
  readonly detail: string;
  readonly percent: number | null;
  readonly onCancel: () => void;
}) {
  const styles = useStyles();
  return (
    <>
      <View style={styles.progline}>
        <Text style={styles.stage}>{stage}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      <LinearProgress percent={percent} accessibilityLabel={stage} />
      <Button size="sheet" variant="ghost" label={CANCEL} onPress={onCancel} />
    </>
  );
}

function InstallDock(props: ToolInstallBarProps) {
  const missing = props.needs.filter(
    (need) => need.state === NEED_STATE.missing,
  );
  return (
    <>
      <Button
        size="sheet"
        variant="primary"
        icon="saveInto"
        label={installLabel(props.installBytes, missing.length + 1)}
        onPress={props.onInstall}
      />
      {missing.length === 0 ? null : (
        <SheetHint>{installWithHint(props.name, missing)}</SheetHint>
      )}
    </>
  );
}

function UnavailableDock({
  name,
  needs,
  onInstall,
}: Pick<ToolInstallBarProps, 'name' | 'needs' | 'onInstall'>) {
  const styles = useStyles();
  const unavailable = needs
    .filter((need) => need.state === NEED_STATE.unavailable)
    .map((need) => need.name);
  return (
    <>
      <Button
        size="sheet"
        variant="primary"
        icon="saveInto"
        label={INSTALL}
        onPress={onInstall}
        disabled
      />
      <View style={styles.warningLine}>
        <Icon name="warning" size="control" color="amberInk" />
        <View style={styles.warningText}>
          <SheetHint tone="warning">
            {unavailableHint(name, unavailable)}
          </SheetHint>
        </View>
      </View>
    </>
  );
}

function DockContent(props: ToolInstallBarProps): ReactNode {
  const { onCancel, requirement } = props;
  const job = requirement?.job ?? props.job;
  switch (props.dock) {
    case PAGE_DOCK.install:
      return <InstallDock {...props} />;
    case PAGE_DOCK.unavailable:
      return <UnavailableDock {...props} />;
    case PAGE_DOCK.optIn:
      return (
        <Button
          size="sheet"
          variant="primary"
          label={TURN_ON_DOWNLOADS}
          onPress={props.onOptIn}
        />
      );
    case PAGE_DOCK.downloading:
      return (
        <Progress
          stage={
            job === undefined
              ? DOWNLOADING
              : downloadingLabel(requirement?.name ?? null, job)
          }
          detail={
            job === undefined
              ? ''
              : formatBytesOf(job.receivedBytes, job.totalBytes)
          }
          percent={job === undefined ? null : progressPercent(job)}
          onCancel={onCancel}
        />
      );
    case PAGE_DOCK.checking:
      return (
        <Progress
          stage={CHECKING}
          detail={THEN_INSTALLING}
          percent={null}
          onCancel={onCancel}
        />
      );
    case PAGE_DOCK.installing:
      return (
        <Progress
          stage={INSTALLING}
          detail=""
          percent={null}
          onCancel={onCancel}
        />
      );
    case PAGE_DOCK.done:
      return (
        <>
          {props.onOpen === undefined ? null : (
            <Button
              size="sheet"
              variant="primary"
              label={OPEN_NOW}
              onPress={props.onOpen}
            />
          )}
          <Button size="sheet" label={DONE} onPress={props.onDismiss} />
        </>
      );
    case PAGE_DOCK.retry:
      return (
        <>
          <Button
            size="sheet"
            variant="primary"
            icon="analyzing"
            label={TRY_AGAIN_LABEL}
            onPress={props.onInstall}
          />
          <Button
            size="sheet"
            variant="ghost"
            label={CANCEL}
            onPress={props.onDismiss}
          />
        </>
      );
    case PAGE_DOCK.reinstall:
      return (
        <>
          <Button
            size="sheet"
            variant="primary"
            icon="saveInto"
            label={reinstallLabel(props.sizeBytes)}
            onPress={props.onInstall}
          />
          <Button
            size="sheet"
            icon="delete"
            label={REMOVE}
            onPress={props.onRemove}
          />
        </>
      );
    case PAGE_DOCK.remove:
      return (
        <Button
          size="sheet"
          icon="delete"
          label={REMOVE}
          onPress={props.onRemove}
        />
      );
  }
}

export function ToolInstallBar(props: ToolInstallBarProps) {
  const styles = useToolScreenStyles();
  return (
    <View style={styles.dock}>
      <DockContent {...props} />
    </View>
  );
}
