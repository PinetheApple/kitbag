import type { DroneAbsence } from '@kitbag/core-plugin-api';
import { useTools } from '@kitbag/core-state';
import { useCallback } from 'react';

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

export function useTrainerDrone(): TrainerDroneWiring {
  const droneOn = useToolOn()(TOOL_ID.drone);
  const off = useTools((s) => s.off);
  const setOff = useTools((s) => s.setOff);
  const onDroneAction = useCallback(() => {
    setOff(toolSwitchStep(off, TOOL_ID.drone, true).off);
  }, [off, setOff]);
  return {
    key: droneOn ? REMOUNT_ON_DRONE_SWITCH.on : REMOUNT_ON_DRONE_SWITCH.off,
    droneAbsence: DRONE_ABSENCE,
    onDroneAction,
  };
}
