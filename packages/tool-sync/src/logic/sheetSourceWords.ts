import type { TempoLine } from './tempoLine.ts';

export function sheetSourceWords({
  lead,
  rung,
}: Pick<TempoLine, 'lead' | 'rung'>): string {
  return rung === '' ? '' : lead + rung;
}
