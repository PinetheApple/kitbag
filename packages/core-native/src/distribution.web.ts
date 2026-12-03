import type * as Native from './distribution.ts';

export const getDistribution: typeof Native.getDistribution = () => {
  throw new Error('web is not a distribution');
};

export const downloadsTools: typeof Native.downloadsTools = () => false;
