import { A4Sheet, Button, Sheet } from '@kitbag/core-design';
import type { DroneSheetProps } from '@kitbag/core-plugin-api';
import { useCallback, useState } from 'react';

import {
  A4_HINT_DETAIL,
  CLOSE_LABEL,
  DRONE_TITLE,
  PLAY_LABEL,
  STOP_LABEL,
} from './droneCopy.ts';
import { useDrone } from './DroneContext.tsx';
import { DroneControls } from './DroneControls.tsx';

export function DroneSheet({ onClose }: DroneSheetProps) {
  const { drone, host } = useDrone();
  const on = drone.power((s) => s.on);
  const a4Hz = host.a4.useHz();
  const [visible, setVisible] = useState(true);
  const [a4Open, setA4Open] = useState(false);
  const dismiss = useCallback(() => {
    setVisible(false);
  }, []);
  const openA4 = useCallback(() => {
    setA4Open(true);
  }, []);
  const closeA4 = useCallback(() => {
    setA4Open(false);
  }, []);
  return (
    <>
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
        onDismiss={dismiss}
        onClosed={onClose}
      >
        <DroneControls onOpenA4={openA4} />
      </Sheet>
      <A4Sheet
        visible={a4Open}
        hz={a4Hz}
        range={host.a4.range}
        bottomInset={0}
        hintDetail={A4_HINT_DETAIL}
        onChange={drone.actions.setA4}
        onDismiss={closeA4}
      />
    </>
  );
}
