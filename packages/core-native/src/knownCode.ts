export function oneOf<T extends string>(
  codes: Readonly<Record<string, T>>,
  value: string | null,
): T | undefined {
  return Object.values(codes).find((code) => code === value);
}
