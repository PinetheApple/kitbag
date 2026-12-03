export function rowsOf<T>(
  items: readonly T[],
  columns: number,
): readonly (readonly T[])[] {
  return Array.from({ length: Math.ceil(items.length / columns) }, (_, row) =>
    items.slice(row * columns, (row + 1) * columns),
  );
}

export function fillerCount(row: readonly unknown[], columns: number): number {
  return Math.max(columns - row.length, 0);
}
