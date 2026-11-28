import type { BadgeTone } from './components/Badge.tsx';
import type { IconName } from './icons.ts';

export const REANALYZE_LABEL = 'Re-analyse';

export interface BadgeSpec {
  readonly key: string;
  readonly label: string;
  readonly spoken: string;
  readonly tone: BadgeTone;
  readonly icon?: IconName;
}

const SONG_STATUS_BADGES = {
  pending: {
    key: 'status',
    label: 'NOT ANALYZED',
    spoken: 'Not analyzed yet',
    tone: 'default',
  },
  analyzing: {
    key: 'status',
    label: 'ANALYZING',
    icon: 'analyzing',
    spoken: 'Analyzing',
    tone: 'warning',
  },
  grid: {
    key: 'status',
    label: 'GRID',
    icon: 'check',
    spoken: 'Beat grid ready',
    tone: 'success',
  },
  noGrid: {
    key: 'status',
    label: 'NO GRID',
    spoken: 'No beat grid found',
    tone: 'default',
  },
  failed: {
    key: 'status',
    label: 'FAILED',
    icon: 'error',
    spoken: 'Analysis failed',
    tone: 'danger',
  },
} as const satisfies Readonly<Record<string, BadgeSpec>>;

type SongStatus = keyof typeof SONG_STATUS_BADGES;

export function songStatusBadge(status: SongStatus): BadgeSpec {
  return SONG_STATUS_BADGES[status];
}
