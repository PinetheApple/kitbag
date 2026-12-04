import {
  bodyLineHeight,
  Button,
  Card,
  createThemedStyles,
  EditCheckRow,
  EditGroup,
  EditValue,
  lineRatio,
  Sheet,
  textRoles,
  textStyle,
  toolsManager,
} from '@kitbag/core-design';
import type { ToolDataUsage } from '@kitbag/core-state';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatBytes } from './bytes.ts';
import { CANCEL } from './dataFolderText.ts';
import {
  ALSO_DELETE_DATA,
  DELETE_DATA,
  DELETED_FOREVER,
  deleteDataBody,
  deleteDataTitle,
  dependentsWarning,
  removeBody,
  removeLabel,
  removeTitle,
  WARNING_LABEL,
} from './toolPageText.ts';
import { useToolScreenStyles } from './toolScreenStyles.ts';

const useStyles = createThemedStyles((theme) => ({
  warning: {
    ...textStyle(textRoles.sheetHint),
    lineHeight: textRoles.sheetHint.size * lineRatio.hint,
    color: theme.feedback.danger.ink,
    paddingHorizontal: toolsManager.introH,
  },
  cardBody: {
    ...textStyle(textRoles.fieldLabel),
    lineHeight: textRoles.fieldLabel.size * bodyLineHeight,
    color: theme.color.text2,
  },
}));

function DependentsWarning({
  name,
  dependents,
}: {
  readonly name: string;
  readonly dependents: readonly string[];
}) {
  const own = useStyles();
  if (dependents.length === 0) return null;
  return (
    <Card emphasis="warning" statusIcon="warning" statusLabel={WARNING_LABEL}>
      <Text style={own.cardBody}>{dependentsWarning(name, dependents)}</Text>
    </Card>
  );
}

export interface RemoveToolDialogProps {
  readonly visible: boolean;
  readonly name: string;
  readonly data: ToolDataUsage;
  readonly hasTile: boolean;
  readonly dependents: readonly string[];
  readonly onConfirm: (deleteData: boolean) => void;
  readonly onCancel: () => void;
}

export function RemoveToolDialog({
  visible,
  name,
  data,
  hasTile,
  dependents,
  onConfirm,
  onCancel,
}: RemoveToolDialogProps) {
  const styles = useToolScreenStyles();
  const own = useStyles();
  const insets = useSafeAreaInsets();
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    if (visible) setDeleting(false);
  }, [visible]);
  const toggle = useCallback(() => {
    setDeleting((value) => !value);
  }, []);
  const hasData = data.items > 0;
  const deletingData = hasData && deleting;
  const confirm = useCallback(() => {
    onConfirm(deletingData);
  }, [onConfirm, deletingData]);
  return (
    <Sheet
      visible={visible}
      title={removeTitle(name)}
      dismissLabel={CANCEL}
      bottomInset={insets.bottom}
      onDismiss={onCancel}
    >
      <DependentsWarning name={name} dependents={dependents} />
      <Text style={styles.body}>
        {removeBody(data.items, deletingData, hasTile)}
      </Text>
      {hasData ? (
        <EditGroup>
          <EditCheckRow
            label={ALSO_DELETE_DATA}
            checked={deleting}
            onToggle={toggle}
          >
            <EditValue muted>{formatBytes(data.bytes)}</EditValue>
          </EditCheckRow>
        </EditGroup>
      ) : null}
      {deletingData ? <Text style={own.warning}>{DELETED_FOREVER}</Text> : null}
      <View style={styles.actions}>
        <Button fill size="sheet" label={CANCEL} onPress={onCancel} />
        <Button
          fill
          size="sheet"
          variant="destructive"
          label={removeLabel(deletingData, dependents.length > 0)}
          onPress={confirm}
        />
      </View>
    </Sheet>
  );
}

export interface DeleteToolDataDialogProps {
  readonly visible: boolean;
  readonly name: string;
  readonly data: ToolDataUsage;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function DeleteToolDataDialog({
  visible,
  name,
  data,
  onConfirm,
  onCancel,
}: DeleteToolDataDialogProps) {
  const styles = useToolScreenStyles();
  const insets = useSafeAreaInsets();
  return (
    <Sheet
      visible={visible}
      title={deleteDataTitle(name)}
      dismissLabel={CANCEL}
      bottomInset={insets.bottom}
      onDismiss={onCancel}
    >
      <Text style={styles.body}>{deleteDataBody(data)}</Text>
      <View style={styles.actions}>
        <Button fill size="sheet" label={CANCEL} onPress={onCancel} />
        <Button
          fill
          size="sheet"
          variant="destructive"
          label={DELETE_DATA}
          onPress={onConfirm}
        />
      </View>
    </Sheet>
  );
}
