import type {
  DroneSheetProps,
  ToolDrone,
  ToolHost,
  ToolToneInstrument,
} from '@kitbag/core-plugin-api';
import { useMemo, type ComponentType } from 'react';

export interface TrainerDrone {
  readonly installed: boolean;
  readonly on: boolean;
  readonly rootMidi: number;
  readonly voicing: string;
  readonly instrument: string;
  readonly play: () => void;
  readonly stop: () => void;
  readonly Sheet: ComponentType<DroneSheetProps> | undefined;
}

export type UseTrainerDrone = () => TrainerDrone;

export type IntonationHost = Pick<
  ToolHost,
  'store' | 'tone' | 'tuner' | 'haptics' | 'drone' | 'outputRoute'
>;

const ignore = (): void => undefined;

function missingDrone(
  rootMidi: number,
  instrument: ToolToneInstrument,
): UseTrainerDrone {
  return function useMissingDrone(): TrainerDrone {
    const { name } = instrument.use();
    return useMemo(
      () => ({
        installed: false,
        on: false,
        rootMidi,
        voicing: '',
        instrument: name,
        play: ignore,
        stop: ignore,
        Sheet: undefined,
      }),
      [name],
    );
  };
}

function hostDrone(
  drone: ToolDrone,
  instrument: ToolToneInstrument,
): UseTrainerDrone {
  const { Sheet, actions, useOn, useRootMidi } = drone;
  const useVoicing = drone.useVoicing ?? drone.useSummary;
  return function useHostDrone(): TrainerDrone {
    const on = useOn();
    const rootMidi = useRootMidi();
    const voicing = useVoicing();
    const { name } = instrument.use();
    return useMemo(
      () => ({
        installed: true,
        on,
        rootMidi,
        voicing,
        instrument: name,
        play: actions.play,
        stop: actions.stop,
        Sheet,
      }),
      [on, rootMidi, voicing, name],
    );
  };
}

export function trainerDrone(host: IntonationHost): UseTrainerDrone {
  return host.drone === undefined
    ? missingDrone(host.tone.constants.defaultNote, host.tone.instrument)
    : hostDrone(host.drone, host.tone.instrument);
}
