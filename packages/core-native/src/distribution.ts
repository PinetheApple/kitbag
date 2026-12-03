import { KB_DISTRIBUTION } from './generated/nativeConstants.gen.ts';
import { getKitbagCommands } from './NativeKitbagCommands';

const DISTRIBUTIONS: ReadonlySet<string> = new Set(
  Object.values(KB_DISTRIBUTION),
);

function isDistribution(value: string): value is KB_DISTRIBUTION {
  return DISTRIBUTIONS.has(value);
}

export function getDistribution(): KB_DISTRIBUTION {
  const { distribution } = getKitbagCommands().getConstants();
  if (!isDistribution(distribution)) {
    throw new Error(`unknown distribution ${distribution}`);
  }
  return distribution;
}

export function downloadsTools(): boolean {
  return getDistribution() === KB_DISTRIBUTION.github;
}
