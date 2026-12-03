import type { ToolDrone, ToolHost } from '@kitbag/core-plugin-api';
import { useMemo } from 'react';

export interface TrainerDrone {
  readonly installed: boolean;
  readonly on: boolean;
  readonly rootMidi: number;
  readonly play: () => void;
  readonly stop: () => void;
  readonly setRoot: (pitchClass: number) => void;
}

export type UseTrainerDrone = () => TrainerDrone;

const ignore = (): void => undefined;

function missingDrone(rootMidi: number): UseTrainerDrone {
  const drone: TrainerDrone = {
    installed: false,
    on: false,
    rootMidi,
    play: ignore,
    stop: ignore,
    setRoot: ignore,
  };
  return () => drone;
}

function hostDrone(drone: ToolDrone): UseTrainerDrone {
  const { actions, useOn, useRootMidi } = drone;
  return function useHostDrone(): TrainerDrone {
    const on = useOn();
    const rootMidi = useRootMidi();
    return useMemo(
      () => ({
        installed: true,
        on,
        rootMidi,
        play: actions.play,
        stop: actions.stop,
        setRoot: actions.setRoot,
      }),
      [on, rootMidi],
    );
  };
}

export function trainerDrone(host: ToolHost): UseTrainerDrone {
  return host.drone === undefined
    ? missingDrone(host.tone.constants.defaultNote)
    : hostDrone(host.drone);
}
