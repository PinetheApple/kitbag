import {
  createThemedStyles,
  intonationStrip as strip,
  intonationText,
  space,
  textStyle,
} from '@kitbag/core-design';
import { useCallback, useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';

import type { BandCents } from '../logic.ts';
import type { StripResult } from './DragStrip.tsx';
import {
  bandEdgeLabel,
  CENTRE_LABEL,
  STRIP_END_LABELS,
  ZERO_LABEL,
} from './earText.ts';
import { stripFraction, tickLabelLeft, type TickAlign } from './stripMath.ts';

interface StripTickLabel {
  readonly text: string;
  readonly fraction: number;
  readonly align: TickAlign;
  readonly emphasis: boolean;
}

const LABEL_OVERHANG = space.screenInset + strip.tickInset;

interface LabelSize {
  readonly width: number;
  readonly height: number;
}

const useStyles = createThemedStyles((theme) => ({
  ticks: {
    minHeight: strip.tickHeight,
    marginTop: strip.tickInset,
    marginHorizontal: strip.tickInset,
  },
  tick: {
    ...textStyle(intonationText.tick),
    position: 'absolute',
    top: 0,
    left: 0,
    color: theme.color.text2,
  },
  centreTick: {
    ...textStyle(intonationText.centreTick),
    color: theme.color.text,
  },
  unmeasured: { opacity: 0 },
}));

const END_LABELS: readonly StripTickLabel[] = [
  {
    text: STRIP_END_LABELS.flat,
    fraction: 0,
    align: 'start',
    emphasis: false,
  },
  {
    text: STRIP_END_LABELS.sharp,
    fraction: 1,
    align: 'end',
    emphasis: false,
  },
];

function bandLabelsOf(band: BandCents): readonly StripTickLabel[] {
  const edge = (side: -1 | 1, text: string): StripTickLabel => ({
    text,
    fraction: stripFraction(side * band),
    align: 'centre',
    emphasis: false,
  });
  return [
    ...END_LABELS,
    edge(-1, bandEdgeLabel(band, -1)),
    {
      text: ZERO_LABEL,
      fraction: stripFraction(0),
      align: 'centre',
      emphasis: false,
    },
    edge(1, bandEdgeLabel(band, 1)),
  ];
}

function labelsOf(result: StripResult | null): readonly StripTickLabel[] {
  if (result === null) return END_LABELS;
  const { centreCents, band } = result;
  return [
    {
      text: bandEdgeLabel(band, -1),
      fraction: stripFraction(centreCents - band),
      align: 'centre',
      emphasis: false,
    },
    {
      text: CENTRE_LABEL,
      fraction: stripFraction(centreCents),
      align: 'centre',
      emphasis: true,
    },
    {
      text: bandEdgeLabel(band, 1),
      fraction: stripFraction(centreCents + band),
      align: 'centre',
      emphasis: false,
    },
  ];
}

function TickLabel({
  label,
  rowWidth,
  size,
  onSize,
}: {
  readonly label: StripTickLabel;
  readonly rowWidth: number | null;
  readonly size: LabelSize | undefined;
  readonly onSize: (text: string, size: LabelSize) => void;
}) {
  const styles = useStyles();
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      onSize(label.text, { width, height });
    },
    [label.text, onSize],
  );
  const place =
    rowWidth === null || size === undefined
      ? styles.unmeasured
      : {
          transform: [
            {
              translateX: tickLabelLeft(
                label.fraction * rowWidth,
                size.width,
                rowWidth,
                label.align,
                LABEL_OVERHANG,
              ),
            },
          ],
        };
  return (
    <Text
      onLayout={onLayout}
      style={[styles.tick, label.emphasis && styles.centreTick, place]}
    >
      {label.text}
    </Text>
  );
}

export function StripTicks({
  result,
  band,
}: {
  readonly result: StripResult | null;
  readonly band?: BandCents;
}) {
  const styles = useStyles();
  const [rowWidth, setRowWidth] = useState<number | null>(null);
  const [sizes, setSizes] = useState<Readonly<Record<string, LabelSize>>>({});
  const onRowLayout = useCallback((event: LayoutChangeEvent) => {
    setRowWidth(event.nativeEvent.layout.width);
  }, []);
  const onSize = useCallback((text: string, size: LabelSize) => {
    setSizes((known) => ({ ...known, [text]: size }));
  }, []);
  const labels = band === undefined ? labelsOf(result) : bandLabelsOf(band);
  const height = Math.max(
    0,
    ...labels.map((label) => sizes[label.text]?.height ?? 0),
  );
  return (
    <View style={[styles.ticks, { height }]} onLayout={onRowLayout}>
      {labels.map((label) => (
        <TickLabel
          key={label.text}
          label={label}
          rowWidth={rowWidth}
          size={sizes[label.text]}
          onSize={onSize}
        />
      ))}
    </View>
  );
}
