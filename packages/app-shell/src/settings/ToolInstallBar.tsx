import {
  bodyLineHeight,
  Button,
  CANCEL_LABEL,
  createThemedStyles,
  DONE_LABEL,
  Icon,
  LinearProgress,
  REMOVE_LABEL,
  space,
  textRoles,
  textStyle,
  toolsManager,
  TRY_AGAIN_LABEL,
} from '@kitbag/core-design';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { TURN_ON_DOWNLOADS } from './toolDownloadsText.ts';
import { NEED_STATE, PAGE_DOCK, type ToolPageModel } from './toolPageModel.ts';
import { formatBytesOf } from './bytes.ts';
import {
  CHECKING,
  downloadingLabel,
  INSTALL,
  INSTALLING,
  installLabel,
  installWithHint,
  OPEN_NOW,
  progressPercent,
  reinstallLabel,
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
    warningLine: {
      flexDirection: 'row',
      gap: space.chipGap,
      paddingHorizontal: toolsManager.introH,
    },
    warningText: { flex: 1, paddingHorizontal: 0 },
  };
});

export interface ToolInstallBarProps {
  readonly model: ToolPageModel;
  readonly name: string;
  readonly sizeBytes: number;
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
      <Button
        size="sheet"
        variant="ghost"
        label={CANCEL_LABEL}
        onPress={onCancel}
      />
    </>
  );
}

function DownloadProgress({
  model,
  onCancel,
}: Pick<ToolInstallBarProps, 'model' | 'onCancel'>) {
  const job = model.dockJob;
  return (
    <Progress
      stage={downloadingLabel(model.requirement, job)}
      detail={
        job === undefined
          ? ''
          : formatBytesOf(job.receivedBytes, job.totalBytes)
      }
      percent={job === undefined ? null : progressPercent(job)}
      onCancel={onCancel}
    />
  );
}

function InstallDock({
  model,
  name,
  onInstall,
}: Pick<ToolInstallBarProps, 'model' | 'name' | 'onInstall'>) {
  const shared = useToolScreenStyles();
  const { toInstall } = model;
  return (
    <>
      <Button
        size="sheet"
        variant="primary"
        icon="saveInto"
        label={installLabel(model.installBytes, toInstall.length + 1)}
        onPress={onInstall}
      />
      {toInstall.length === 0 ? null : (
        <Text style={shared.hint}>{installWithHint(name, toInstall)}</Text>
      )}
    </>
  );
}

function UnavailableDock({
  model,
  name,
  onInstall,
}: Pick<ToolInstallBarProps, 'model' | 'name' | 'onInstall'>) {
  const styles = useStyles();
  const shared = useToolScreenStyles();
  const unavailable = model.needs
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
        <Icon name="warning" size="chevron" color="amber" />
        <Text style={[shared.hint, styles.warningText]}>
          {unavailableHint(name, unavailable)}
        </Text>
      </View>
    </>
  );
}

function DockContent(props: ToolInstallBarProps): ReactNode {
  const { onCancel } = props;
  switch (props.model.dock) {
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
      return <DownloadProgress model={props.model} onCancel={onCancel} />;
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
          <Button size="sheet" label={DONE_LABEL} onPress={props.onDismiss} />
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
            label={CANCEL_LABEL}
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
            label={REMOVE_LABEL}
            onPress={props.onRemove}
          />
        </>
      );
    case PAGE_DOCK.remove:
      return (
        <Button
          size="sheet"
          icon="delete"
          label={REMOVE_LABEL}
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
