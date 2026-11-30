import {
  ANALYSIS_STATUS,
  type LibraryRow,
  type LibrarySongRow,
  type SongFiles,
} from '@kitbag/core-db';
import type { LibraryConstants, PickedDocument } from '@kitbag/core-native';

import type { RowFiles } from '../storage/missingRows.ts';
import { songBadge } from './badge.ts';

export { songBadge, type SongBadge } from './badge.ts';

export type LibraryView = 'songs' | 'stems';

export interface LibrarySummary {
  readonly songCount: number;
  readonly analyzedCount: number;
  readonly stemSongCount: number;
}

const AUDIO_MIME_PREFIX = 'audio/';
const NONSTANDARD_MIME_PREFIX = 'x-';
const MIME_PARAMETER_SEPARATOR = ';';

export function mediaType(mimeType: string): string {
  const end = mimeType.indexOf(MIME_PARAMETER_SEPARATOR);
  return (end < 0 ? mimeType : mimeType.slice(0, end)).trim().toLowerCase();
}

function mimeFormat(mimeType: string): string {
  if (!mimeType.startsWith(AUDIO_MIME_PREFIX)) return '';
  const subtype = mimeType.slice(AUDIO_MIME_PREFIX.length);
  return subtype.startsWith(NONSTANDARD_MIME_PREFIX)
    ? subtype.slice(NONSTANDARD_MIME_PREFIX.length)
    : subtype;
}

export type FailureKind =
  | 'missingFile'
  | 'unavailable'
  | 'unsupported'
  | 'damaged'
  | 'interrupted'
  | 'other';

export type AnalysisFailure =
  | {
      readonly kind: 'unsupported';
      readonly keptGrid: boolean;
      readonly format: string;
      readonly supported: readonly string[];
    }
  | {
      readonly kind: Exclude<FailureKind, 'unsupported'>;
      readonly keptGrid: boolean;
    };

const LEADING_DOTS = /^\.+/;

export function storedAudioFormat(stored: string): string {
  const value = mediaType(stored);
  return value.startsWith(AUDIO_MIME_PREFIX)
    ? mimeFormat(value)
    : value.replace(LEADING_DOTS, '');
}

function fileFailureKind(
  error: string,
  currentFiles: RowFiles | null,
  codes: LibraryConstants,
): FailureKind {
  if (currentFiles === 'present') return 'other';
  if (currentFiles === 'missing') return 'missingFile';
  return error === codes.failureMissingFile ? 'missingFile' : 'unavailable';
}

export function failureKind(
  error: string | null,
  format: string,
  codes: LibraryConstants,
  currentFiles: RowFiles | null = null,
): FailureKind {
  if (error === null) return 'other';
  if (currentFiles === 'unavailable') return 'unavailable';
  if (error === codes.failureMissingFile || error === codes.failureUnavailable)
    return fileFailureKind(error, currentFiles, codes);
  if (codes.unsupportedAudioExtensions.includes(format)) return 'unsupported';
  if (error === codes.failureInterrupted) return 'interrupted';
  if (error !== codes.failureUnsupported) return 'other';
  return codes.supportedAudioExtensions.includes(format) ? 'damaged' : 'other';
}

export function analysisFailure(
  song: LibrarySongRow,
  codes: LibraryConstants | null,
  currentFiles: RowFiles | null = null,
): AnalysisFailure | null {
  if (song.analysisStatus !== ANALYSIS_STATUS.failed) return null;
  const keptGrid = song.hasGrid;
  if (codes === null) return { kind: 'other', keptGrid };
  const format = storedAudioFormat(song.format ?? '');
  const kind = failureKind(song.analysisError, format, codes, currentFiles);
  if (kind !== 'unsupported') return { kind, keptGrid };
  return {
    kind,
    keptGrid,
    format,
    supported: codes.supportedAudioFamilies,
  };
}

function isAnalyzed(row: LibraryRow): boolean {
  if (row.kind !== 'song') return false;
  const badge = songBadge(row);
  return badge === 'grid' || badge === 'noGrid';
}

export function inView(row: LibraryRow, view: LibraryView): boolean {
  return view === 'stems' ? row.kind === 'stems' : row.kind === 'song';
}

function searchAdmits(row: LibraryRow, needle: string): boolean {
  if (needle === '') return true;
  const artist = row.kind === 'song' ? row.artist : '';
  return [row.title, artist].some((field) =>
    field.toLocaleLowerCase().includes(needle),
  );
}

const byTitle = new Intl.Collator(undefined, { sensitivity: 'base' });

export function filterRows(
  rows: readonly LibraryRow[],
  query: string,
  view: LibraryView,
): LibraryRow[] {
  const needle = query.trim().toLocaleLowerCase();
  return rows
    .filter((row) => inView(row, view) && searchAdmits(row, needle))
    .sort((a, b) => byTitle.compare(a.title, b.title) || a.id - b.id);
}

export function summarize(rows: readonly LibraryRow[]): LibrarySummary {
  return {
    songCount: rows.filter((row) => row.kind === 'song').length,
    analyzedCount: rows.filter(isAnalyzed).length,
    stemSongCount: rows.filter((row) => row.kind === 'stems').length,
  };
}

const ZIP_EXTENSION = '.zip';

export function isStemArchive(file: {
  readonly name: string;
  readonly mimeType: string;
}): boolean {
  return (
    file.mimeType.includes('zip') ||
    file.name.toLocaleLowerCase().endsWith(ZIP_EXTENSION)
  );
}

export function parentDir(relativePath: string): string {
  const slash = relativePath.lastIndexOf('/');
  return slash < 0 ? '' : relativePath.slice(0, slash);
}

export function audioFormat(relativePath: string): string {
  const name = relativePath.slice(relativePath.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot <= 0 ? '' : name.slice(dot + 1).toLowerCase();
}

export type FormatCheck =
  | { readonly supported: true }
  | { readonly supported: false; readonly format: string }
  | { readonly supported: false; readonly unreadable: true };

type SupportedAudioLists = Pick<
  LibraryConstants,
  | 'supportedAudioExtensions'
  | 'supportedAudioMimeTypes'
  | 'unsupportedAudioExtensions'
  | 'sniffUnreadable'
>;

// Android maps .m4a to audio/mpeg, so a known audio extension outranks the MIME
// type; any other text after a dot may be part of the title.
export function checkAudioFormat(
  file: Pick<PickedDocument, 'name' | 'mimeType'>,
  lists: SupportedAudioLists,
  headerFormat: string,
): FormatCheck {
  const {
    supportedAudioExtensions: extensions,
    supportedAudioMimeTypes: mimeTypes,
    unsupportedAudioExtensions: unsupported,
  } = lists;
  const extension = audioFormat(file.name.trim());
  if (unsupported.includes(extension))
    return { supported: false, format: extension };
  if (headerFormat === lists.sniffUnreadable)
    return { supported: false, unreadable: true };
  if (headerFormat !== '') return { supported: false, format: headerFormat };
  if (extensions.includes(extension)) return { supported: true };
  const mimeType = mediaType(file.mimeType);
  return mimeTypes.includes(mimeType)
    ? { supported: true }
    : { supported: false, format: mimeFormat(mimeType) };
}

export function songFolder(songsDir: string, songUuid: string): string {
  return `${songsDir}/${songUuid}`;
}

export type Removal =
  | { readonly kind: 'folder'; readonly name: string }
  | { readonly kind: 'stemFolder'; readonly name: string }
  | { readonly kind: 'file'; readonly path: string };

export type SongRemoval = Exclude<Removal, { readonly kind: 'stemFolder' }>;

export function fileRemovals(paths: readonly (string | null)[]): SongRemoval[] {
  return paths.flatMap((path) =>
    path === null ? [] : [{ kind: 'file' as const, path }],
  );
}

const FOLDER_NAME = /^[0-9A-Za-z-]+$/;

// The folder is removed whole only when it is named by this row's own uuid,
// which import gave it; any other layout may share a parent with other songs.
export function songRemovals(
  song: SongFiles,
  songsDir: string | null,
): SongRemoval[] {
  const folder = `${songFolder(songsDir ?? '', song.uuid)}/`;
  const ownsFolder =
    songsDir !== null &&
    FOLDER_NAME.test(song.uuid) &&
    song.filePath.startsWith(folder) &&
    !song.filePath.slice(folder.length).includes('/');
  const files = [song.filePath, song.waveformPath];
  if (!ownsFolder) return fileRemovals(files);
  const outside = files.filter((path) => !path?.startsWith(folder));
  return [{ kind: 'folder', name: song.uuid }, ...fileRemovals(outside)];
}
