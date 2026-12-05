import {
  Button,
  ButtonRow,
  CANCEL_LABEL,
  Sheet,
  SheetHint,
} from '@kitbag/core-design';
import { usePlayOrder, useStage } from '@kitbag/core-state';
import { useCallback } from 'react';

import { clearQueueBody } from './upNextText.ts';

interface ClearQueueSheetProps {
  readonly visible: boolean;
  readonly bottomInset: number;
  readonly onCancel: () => void;
}

export function ClearQueueSheet({
  visible,
  bottomInset,
  onCancel,
}: ClearQueueSheetProps) {
  const queueLength = usePlayOrder((s) => s.queue.length);
  const clearQueue = usePlayOrder((s) => s.clearQueue);
  const { name } = useStage();
  const clear = useCallback(() => {
    void clearQueue().finally(onCancel);
  }, [clearQueue, onCancel]);
  return (
    <Sheet
      visible={visible}
      title="Clear the queue?"
      dismissLabel="Keep the queue"
      bottomInset={bottomInset}
      onDismiss={onCancel}
    >
      <SheetHint>{clearQueueBody(queueLength, name)}</SheetHint>
      <ButtonRow>
        <Button fill variant="ghost" label={CANCEL_LABEL} onPress={onCancel} />
        <Button fill variant="destructive" label="Clear" onPress={clear} />
      </ButtonRow>
    </Sheet>
  );
}
