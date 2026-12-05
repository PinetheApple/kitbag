import {
  AppBar,
  BarIconButton,
  Button,
  CANCEL_LABEL,
  ConfirmDialog,
  createThemedStyles,
  onHardwareBack,
  SAVE_LABEL,
  stemSections,
  type NeighbourGaps,
} from '@kitbag/core-design';
import { useLiveStemPlayer } from '@kitbag/core-state';
import { useCallback, useEffect } from 'react';
import { View } from 'react-native';

import {
  hasUnsavedRetime,
  leaveRetimeBody,
  retimeSubtitle,
} from '../logic/retimeView.ts';

const NO_NEIGHBOUR_CONTROLS: NeighbourGaps = {};

const useStyles = createThemedStyles(() => ({
  saveSlot: { marginRight: stemSections.saveEnd },
}));

interface RetimeBarProps {
  readonly onAskReset: () => void;
  readonly onAskLeave: () => void;
}

export function RetimeBar({ onAskReset, onAskLeave }: RetimeBarProps) {
  const styles = useStyles();
  const lines = useLiveStemPlayer((s) => s.lyrics.lines);
  const retime = useLiveStemPlayer((s) => s.retime);
  const retimed = useLiveStemPlayer((s) => s.lyrics.retimed);
  const cancelRetime = useLiveStemPlayer((s) => s.cancelRetime);
  const commitRetime = useLiveStemPlayer((s) => s.commitRetime);
  const unsaved = hasUnsavedRetime(retime);
  const close = useCallback(() => {
    if (unsaved) onAskLeave();
    else cancelRetime();
  }, [unsaved, onAskLeave, cancelRetime]);
  useEffect(() => onHardwareBack(close), [close]);
  const save = useCallback(() => {
    void commitRetime();
  }, [commitRetime]);
  if (retime.kind !== 'recording') return null;
  const canReset = retimed || unsaved;
  return (
    <AppBar
      flush
      title="Retime lyrics"
      subtitle={retimeSubtitle(lines, retime.nextLine, retime.playbackRate)}
      closeLabel="Close retime"
      onClose={close}
      trailing={
        <>
          <BarIconButton
            icon="reset"
            label="Reset to bundle timing"
            disabled={!canReset}
            onPress={onAskReset}
          />
          <View style={styles.saveSlot}>
            <Button
              size="bar"
              variant="primary"
              label={SAVE_LABEL}
              neighbourGapDp={NO_NEIGHBOUR_CONTROLS}
              onPress={save}
            />
          </View>
        </>
      }
    />
  );
}

export function ResetDialog({ onClose }: { readonly onClose: () => void }) {
  const resetRetime = useLiveStemPlayer((s) => s.resetRetime);
  const confirm = useCallback(() => {
    onClose();
    void resetRetime();
  }, [onClose, resetRetime]);
  return (
    <ConfirmDialog
      title="Reset to bundle timing?"
      body="Your taps and offset for this song are dropped. Lyrics go back to the timing that came in the bundle."
      cancelLabel={CANCEL_LABEL}
      confirmLabel="Reset"
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}

export function LeaveDialog({ onClose }: { readonly onClose: () => void }) {
  const retime = useLiveStemPlayer((s) => s.retime);
  const cancelRetime = useLiveStemPlayer((s) => s.cancelRetime);
  const body = leaveRetimeBody(retime);
  if (body === null) return null;
  return (
    <ConfirmDialog
      title="Leave without saving?"
      body={body}
      cancelLabel="Keep tapping"
      confirmLabel="Leave"
      onConfirm={cancelRetime}
      onCancel={onClose}
    />
  );
}
