export const INSTALL_START = {
  started: 'started',
  optIn: 'optIn',
  busy: 'busy',
  unavailable: 'unavailable',
  requirementFailed: 'requirementFailed',
  cancelled: 'cancelled',
} as const;

export type InstallStart = (typeof INSTALL_START)[keyof typeof INSTALL_START];
