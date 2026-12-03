import { EditRow, Slider } from '@kitbag/core-design';
import { useCallback, useEffect } from 'react';
import { View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import {
  fractionOfLevel,
  LEVEL_ACCESSIBILITY_STEP,
  levelOfFraction,
  levelPercent,
} from '../logic/level.ts';
import { ROW_LABEL } from './droneCopy.ts';
import { useDrone } from './DroneContext.tsx';

const FULL_WIDTH = { flex: 1 } as const;

export function VolumeRow() {
  const { drone, host } = useDrone();
  const bounds = host.tone.constants.levelBounds;
  const level = drone.store((s) => s.level);
  const setLevel = drone.actions.setLevel;
  const fraction = useSharedValue(fractionOfLevel(level, bounds));
  useEffect(() => {
    fraction.value = fractionOfLevel(level, bounds);
  }, [fraction, level, bounds]);
  const slide = useCallback(
    (at: number) => {
      setLevel(levelOfFraction(at, bounds));
    },
    [setLevel, bounds],
  );
  return (
    <EditRow label={ROW_LABEL.volume} singleLine>
      <View style={FULL_WIDTH}>
        <Slider
          value={fraction}
          onSlide={slide}
          onRelease={slide}
          step={LEVEL_ACCESSIBILITY_STEP}
          mode="seek"
          accessibilityLabel={ROW_LABEL.volume}
          accessibilityValue={levelPercent(level, bounds)}
        />
      </View>
    </EditRow>
  );
}
