import type { DroneAbsence, DroneAbsent } from '@kitbag/core-plugin-api';
import { useTools } from '@kitbag/core-state';
import { useCallback, useMemo } from 'react';

import { BUILT_TOOL_IDS, TOOL_ID } from '@/home/registry';
import { useToolOn } from '@/home/toolsOn';
import { toolSwitchStep } from '@/settings/toolsText';

const DRONE_ABSENCE: DroneAbsence = BUILT_TOOL_IDS.includes(TOOL_ID.drone)
  ? 'switchedOff'
  : 'notInstalled';
const REMOUNT_ON_DRONE_SWITCH = { on: 'droneOn', off: 'droneOff' } as const;

export interface TrainerDroneWiring {
  readonly key: string;
  readonly droneAbsence: DroneAbsence;
  readonly onDroneAction: () => void;
}

function useTurnDroneOn(): () => void {
  const off = useTools((s) => s.off);
  const setOff = useTools((s) => s.setOff);
  return useCallback(() => {
    setOff(toolSwitchStep(off, TOOL_ID.drone, true).off);
  }, [off, setOff]);
}

export function useTrainerDrone(): TrainerDroneWiring {
  const droneOn = useToolOn()(TOOL_ID.drone);
  const onDroneAction = useTurnDroneOn();
  return {
    key: droneOn ? REMOUNT_ON_DRONE_SWITCH.on : REMOUNT_ON_DRONE_SWITCH.off,
    droneAbsence: DRONE_ABSENCE,
    onDroneAction,
  };
}

export function useDroneAbsent(): DroneAbsent | null {
  const droneOn = useToolOn()(TOOL_ID.drone);
  const onAction = useTurnDroneOn();
  return useMemo(
    () => (droneOn ? null : { absence: DRONE_ABSENCE, onAction }),
    [droneOn, onAction],
  );
}
