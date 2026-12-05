import type { HostApiVersion } from '@kitbag/core-plugin-api';

export const HOST_API: HostApiVersion = { major: 1, minor: 10 };

export interface HostApiNeed {
  readonly major: number;
  readonly minMinor: number;
}

export function hostApiFits(need: HostApiNeed, host: HostApiVersion): boolean {
  return need.major === host.major && need.minMinor <= host.minor;
}
