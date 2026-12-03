type Fields = Readonly<Record<string, unknown>>;

function isPlainObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function shapeOf(value: unknown): string {
  if (value === null) return 'null';
  return Array.isArray(value) ? 'array' : typeof value;
}

function overlay(
  initial: Fields,
  stored: Fields,
  field: (key: string) => unknown,
): Fields {
  const kept = Object.keys(initial).filter(
    (key) => shapeOf(stored[key]) === shapeOf(initial[key]),
  );
  return {
    ...initial,
    ...Object.fromEntries(kept.map((key) => [key, field(key)])),
  };
}

function mergedField(initial: unknown, stored: unknown): unknown {
  if (!isPlainObject(initial) || !isPlainObject(stored)) return stored;
  return overlay(initial, stored, (key) => stored[key]);
}

export function hydratedFields(initial: object, stored: unknown): Fields {
  if (!isPlainObject(initial)) return {};
  if (!isPlainObject(stored)) return initial;
  return overlay(initial, stored, (key) =>
    mergedField(initial[key], stored[key]),
  );
}

export function withoutKeys(fields: Fields, keys: ReadonlySet<string>): Fields {
  return Object.fromEntries(
    Object.entries(fields).filter(([key]) => !keys.has(key)),
  );
}
