import type { KitbagCommandsSpec } from '@kitbag/core-native';

export type A4Commands = Pick<KitbagCommandsSpec, 'tunerSetA4'>;

let configuredCommands: A4Commands | undefined;

export function configureA4Commands(commands: A4Commands): void {
  if (configuredCommands === undefined) {
    configuredCommands = commands;
    return;
  }
  if (configuredCommands !== commands) {
    throw new Error('A4 commands are already configured');
  }
}

export function getA4Commands(): A4Commands {
  if (configuredCommands === undefined) {
    throw new Error(
      'A4 commands are not configured; call configureA4Commands first',
    );
  }
  return configuredCommands;
}
