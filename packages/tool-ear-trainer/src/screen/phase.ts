import type { EarSession } from '../logic/session.ts';

export function answered(session: EarSession): boolean {
  return session.phase === 'right' || session.phase === 'wrong';
}

export function isLive(session: EarSession): boolean {
  return session.phase === 'asking' || answered(session);
}
