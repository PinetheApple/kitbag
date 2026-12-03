import { FACT_SEPARATOR } from '@kitbag/core-design';
import {
  BPM_SOURCE,
  BPM_SOURCE_CREDIT,
  BPM_SOURCE_LABEL,
  NOT_FOUND_TEXT,
  type BpmSource,
  type LadderRung,
  type SourceCredit,
} from '@kitbag/core-state';

export interface TempoLineInputs {
  readonly bpm: number | null;
  readonly source: BpmSource | null;
  readonly tried: readonly LadderRung[];
  readonly looking: boolean;
  readonly offered?: boolean;
  readonly tapCount?: number | null;
}

export interface TempoLine {
  readonly lead: string;
  readonly rung: string;
  readonly tail: string;
  readonly noTempo: boolean;
  readonly sourced: boolean;
  readonly credit: SourceCredit | null;
}

export const NO_TEMPO_NUMERAL = '––';
export const SET_TEMPO_HINT = 'Tap the pad or the number to set it';
const LOOKING_UP = 'Looking up';
const RUNG_NAME: Readonly<Record<LadderRung, string>> = {
  [BPM_SOURCE.library]: 'library',
  [BPM_SOURCE.getSongBpm]: BPM_SOURCE_LABEL.getsongbpm,
};

const OFFERED_GRID: TempoLine = {
  lead: 'from your ',
  rung: RUNG_NAME[BPM_SOURCE.library],
  tail: ' beat grid',
  noTempo: false,
  sourced: true,
  credit: null,
};

const FOUND_WORDS: Readonly<Record<BpmSource, { lead: string; rung: string }>> =
  {
    [BPM_SOURCE.library]: { lead: 'via ', rung: 'your library' },
    [BPM_SOURCE.getSongBpm]: {
      lead: 'via ',
      rung: RUNG_NAME[BPM_SOURCE.getSongBpm],
    },
    [BPM_SOURCE.tap]: { lead: 'from ', rung: 'tap tempo' },
    [BPM_SOURCE.manual]: { lead: '', rung: BPM_SOURCE_LABEL.manual },
  };

export function shownBpm(bpm: number): string {
  return String(Math.round(bpm));
}

const plain = (lead: string, noTempo: boolean): TempoLine => ({
  lead,
  rung: '',
  tail: '',
  noTempo,
  sourced: false,
  credit: null,
});

export function sheetSourceWords({ lead, rung, sourced }: TempoLine): string {
  return sourced ? lead + rung : '';
}

function notFound(tried: readonly LadderRung[]): string {
  const names = tried.map((rung) => RUNG_NAME[rung]).join(', ');
  return [NOT_FOUND_TEXT, names].join(FACT_SEPARATOR);
}

const fromTaps = (tapCount: number): TempoLine => ({
  lead: 'from ',
  rung: `your ${String(tapCount)} taps`,
  tail: '',
  noTempo: false,
  sourced: true,
  credit: null,
});

export function tempoLine({
  bpm,
  source,
  tried,
  looking,
  offered = false,
  tapCount = null,
}: TempoLineInputs): TempoLine {
  if (offered && bpm !== null && source === BPM_SOURCE.library)
    return OFFERED_GRID;
  if (bpm !== null && source === BPM_SOURCE.tap && tapCount !== null)
    return fromTaps(tapCount);
  if (bpm !== null && source !== null) {
    return {
      ...FOUND_WORDS[source],
      tail: '',
      noTempo: false,
      sourced: true,
      credit:
        source === BPM_SOURCE.getSongBpm ? BPM_SOURCE_CREDIT.getsongbpm : null,
    };
  }
  if (looking) {
    const first = RUNG_NAME[BPM_SOURCE.library];
    return plain([LOOKING_UP, first].join(FACT_SEPARATOR), false);
  }
  if (tried.length === 0) return plain(SET_TEMPO_HINT, false);
  return plain(notFound(tried), true);
}
