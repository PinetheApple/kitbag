import { MS_PER_DAY } from '../dates.ts';

export type ToolConversion = Readonly<{ toolId: string; shippedOn?: string }>;

export type ToolBridge = Readonly<{
  windowDays: number;
  conversions: readonly ToolConversion[];
}>;

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

function utcDay(at: Date | string): number {
  return Math.floor(new Date(at).getTime() / MS_PER_DAY);
}

function isCalendarDay(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    CALENDAR_DAY.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value)
  );
}

function conversion(value: unknown): ToolConversion {
  const toolId: unknown = Reflect.get(Object(value), 'toolId');
  const shippedOn: unknown = Reflect.get(Object(value), 'shippedOn');
  if (typeof toolId !== 'string' || toolId === '')
    throw new Error('every conversion needs a toolId');
  if (shippedOn === undefined) return { toolId };
  if (!isCalendarDay(shippedOn))
    throw new Error(`${toolId}'s shippedOn is not a YYYY-MM-DD day`);
  return { toolId, shippedOn };
}

export function parseToolBridge(json: unknown): ToolBridge {
  const windowDays: unknown = Reflect.get(Object(json), 'windowDays');
  const conversions: unknown = Reflect.get(Object(json), 'conversions');
  if (!Number.isInteger(windowDays) || Number(windowDays) <= 0)
    throw new Error('windowDays must be a whole number of days above zero');
  if (!Array.isArray(conversions))
    throw new Error('the bridge needs a conversions list');
  const parsed = conversions.map(conversion);
  if (new Set(parsed.map((each) => each.toolId)).size !== parsed.length)
    throw new Error('a tool is converted twice');
  return { windowDays: Number(windowDays), conversions: parsed };
}

function shippedBy(
  { shippedOn }: ToolConversion,
  day: number,
): number | undefined {
  if (shippedOn === undefined) return undefined;
  const shipped = utcDay(shippedOn);
  return shipped <= day ? shipped : undefined;
}

export function bridgedTools(bridge: ToolBridge, today: Date): string[] {
  const day = utcDay(today);
  const shipped = bridge.conversions.flatMap((conversion) => {
    const on = shippedBy(conversion, day);
    return on === undefined ? [] : [{ toolId: conversion.toolId, on }];
  });
  if (shipped.length === 0) return [];
  const lastShipped = Math.max(...shipped.map(({ on }) => on));
  const closed =
    shipped.length === bridge.conversions.length &&
    day - lastShipped >= bridge.windowDays;
  return closed ? [] : shipped.map(({ toolId }) => toolId);
}

export function unrecordedConversions(
  bridge: ToolBridge,
  today: Date,
  indexed: ReadonlySet<string>,
): string[] {
  const day = utcDay(today);
  return bridge.conversions
    .filter(
      (conversion) =>
        indexed.has(conversion.toolId) &&
        shippedBy(conversion, day) === undefined,
    )
    .map(({ toolId }) => toolId);
}
