import { Button, Sheet } from '@kitbag/core-design';

import {
  CLOSE_LABEL,
  DRONE_TITLE,
  PLAY_LABEL,
  STOP_LABEL,
} from './droneCopy.ts';
import { DroneContext, useDrone } from './DroneContext.tsx';
import { DroneControls } from './DroneControls.tsx';

export interface DroneSheetProps {
  readonly visible: boolean;
  readonly bottomInset: number;
  readonly onDismiss: () => void;
  readonly onOpenA4: () => void;
}

export function DroneSheet({
  visible,
  bottomInset,
  onDismiss,
  onOpenA4,
}: DroneSheetProps) {
  // The sheet host renders the body outside this tree, so the binding is passed on.
  const binding = useDrone();
  const { drone } = binding;
  const on = drone.store((s) => s.on);
  return (
    <Sheet
      visible={visible}
      title={DRONE_TITLE}
      titleAction={
        <Button
          variant="primary"
          size="small"
          icon={on ? 'stop' : 'play'}
          label={on ? STOP_LABEL : PLAY_LABEL}
          onPress={drone.actions.toggle}
        />
      }
      dismissLabel={CLOSE_LABEL}
      bottomInset={bottomInset}
      onDismiss={onDismiss}
    >
      <DroneContext.Provider value={binding}>
        <DroneControls onOpenA4={onOpenA4} />
      </DroneContext.Provider>
    </Sheet>
  );
}
