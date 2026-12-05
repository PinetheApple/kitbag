export function unionIds(
  ids: readonly string[],
  more: readonly string[],
): readonly string[] {
  return [...ids, ...more.filter((id) => !ids.includes(id))];
}

export function withoutIds(
  ids: readonly string[],
  gone: readonly string[],
): readonly string[] {
  return ids.filter((id) => !gone.includes(id));
}
