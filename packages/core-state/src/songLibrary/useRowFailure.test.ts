/* eslint-disable @typescript-eslint/no-deprecated */
import type { LibraryRow } from '@kitbag/core-db';
import type { LibraryConstants } from '@kitbag/core-native';
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it } from 'vitest';

import type { RowFiles } from '../storage/missingRows.ts';
import { songRow, stemsRow } from '../storage/fixtures.test-helper.ts';
import type { AnalysisFailure } from './logic.ts';
import { rowKey } from './rowKey.ts';
import { songLibraryStore } from './store.ts';
import { CODES } from './store.test-helper.ts';
import { useRowFailure, useRowFiles } from './useRowFailure.ts';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const INITIAL = songLibraryStore.getState();
const FAILED = songRow({
  analysisStatus: 'failed',
  analysisError: CODES.failureMissingFile,
});
const STEMS = stemsRow();

interface Seen {
  files?: RowFiles | null;
  failure?: AnalysisFailure | null;
}

interface ProbeProps {
  readonly row: LibraryRow | null;
  readonly seen: Seen;
}

function Probe({ row, seen }: ProbeProps) {
  seen.files = useRowFiles(row);
  seen.failure = useRowFailure(row);
  return null;
}

let renderer: ReactTestRenderer | undefined;

function library(
  files: RowFiles | null,
  codes: LibraryConstants | null = CODES,
  stemsFiles: RowFiles | null = files,
) {
  const rowFiles = new Map<string, RowFiles>();
  if (files !== null) {
    rowFiles.set(rowKey(FAILED), files);
  }
  if (stemsFiles !== null) {
    rowFiles.set(rowKey(STEMS), stemsFiles);
  }
  act(() => {
    songLibraryStore.setState({ rows: [FAILED, STEMS], codes, rowFiles });
  });
}

function seenFor(row: LibraryRow | null): Seen {
  const seen: Seen = {};
  act(() => {
    renderer = create(createElement(Probe, { row, seen }));
  });
  return seen;
}

afterEach(() => {
  act(() => {
    renderer?.unmount();
  });
  renderer = undefined;
  songLibraryStore.setState(INITIAL, true);
});

describe('row files and analysis failure from the library store', () => {
  it('reads nothing for no row', () => {
    library('unavailable');
    expect(seenFor(null)).toEqual({ files: null, failure: null });
  });

  it('reads the files of the row it is given', () => {
    library('missing', CODES, 'present');
    expect(seenFor(FAILED).files).toBe('missing');
    renderer?.unmount();
    expect(seenFor(STEMS).files).toBe('present');
  });

  it('reads null files for a row the store has not checked', () => {
    library(null);
    expect(seenFor(FAILED).files).toBeNull();
  });

  it('gives a stem song files but never an analysis failure', () => {
    library('unavailable');
    expect(seenFor(STEMS)).toEqual({ files: 'unavailable', failure: null });
  });

  it('gives a song whose analysis did not fail no failure', () => {
    library('unavailable');
    expect(seenFor(songRow()).failure).toBeNull();
  });

  it('reads a failure as other before the native codes are known', () => {
    library('unavailable', null);
    expect(seenFor(FAILED).failure).toEqual({ kind: 'other', keptGrid: false });
  });

  it('reads a failed song as unavailable while its files are on a card that is out', () => {
    library('unavailable');
    expect(seenFor(FAILED).failure?.kind).toBe('unavailable');
  });

  it('follows the store when the card comes back', () => {
    library('unavailable');
    const seen = seenFor(FAILED);
    library('present');
    expect(seen.failure?.kind).toBe('other');
    library('missing');
    expect(seen.failure?.kind).toBe('missingFile');
  });
});
