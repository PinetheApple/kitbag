import type {
  DroneSheetProps,
  ToolDrone,
  ToolHost,
} from '@kitbag/core-plugin-api';
import { useMemo, type ComponentType } from 'react';

export interface TrainerDrone {
  readonly installed: boolean;
  readonly on: boolean;
  readonly rootMidi: number;
  readonly summary: string;
  readonly play: () => void;
  readonly stop: () => void;
  readonly Sheet: ComponentType<DroneSheetProps> | undefined;
}

export type UseTrainerDrone = () => TrainerDrone;

export type DroneAbsence = 'switchedOff' | 'notInstalled';

export type IntonationHost = Pick<
  ToolHost,
  'store' | 'tone' | 'tuner' | 'haptics' | 'drone'
>;

const ignore = (): void => undefined;

function missingDrone(rootMidi: number): UseTrainerDrone {
  const drone: TrainerDrone = {
    installed: false,
    on: false,
    rootMidi,
    summary: '',
    play: ignore,
    stop: ignore,
    Sheet: undefined,
  };
  return () => drone;
}

function hostDrone(drone: ToolDrone): UseTrainerDrone {
  const { Sheet, actions, useOn, useRootMidi, useSummary } = drone;
  return function useHostDrone(): TrainerDrone {
    const on = useOn();
    const rootMidi = useRootMidi();
    const summary = useSummary();
    return useMemo(
      () => ({
        installed: true,
        on,
        rootMidi,
        summary,
        play: actions.play,
        stop: actions.stop,
        Sheet,
      }),
      [on, rootMidi, summary],
    );
  };
}

export function trainerDrone(host: IntonationHost): UseTrainerDrone {
  return host.drone === undefined
    ? missingDrone(host.tone.constants.defaultNote)
    : hostDrone(host.drone);
}
