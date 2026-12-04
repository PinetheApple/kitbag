import { BPM_SOURCE_CREDIT, type SourceCredit } from '@kitbag/core-state';

export interface Attribution {
  readonly name: string;
  readonly licence: string;
  readonly vendoredAt?: string;
}

export const ATTRIBUTIONS: readonly Attribution[] = [
  { name: 'miniaudio', licence: 'MIT-0', vendoredAt: 'miniaudio.h' },
  { name: 'QM-DSP', licence: 'GPL-2.0-or-later', vendoredAt: 'qm-dsp' },
  {
    name: 'kissfft',
    licence: 'BSD-3-Clause',
    vendoredAt: 'qm-dsp/ext/kissfft',
  },
  {
    name: 'Signalsmith Stretch',
    licence: 'MIT',
    vendoredAt: 'signalsmith/stretch',
  },
  {
    name: 'signalsmith-linear',
    licence: 'MIT',
    vendoredAt: 'signalsmith/linear',
  },
  { name: 'MuseScore_General', licence: 'MIT' },
  { name: 'Space Grotesk', licence: 'OFL-1.1' },
  { name: 'Inter', licence: 'OFL-1.1' },
  { name: 'Material Design Icons', licence: 'Pictogrammers Free License' },
  { name: '@expo/vector-icons', licence: 'MIT' },
];

export const BPM_CREDITS: readonly SourceCredit[] =
  Object.values(BPM_SOURCE_CREDIT);
