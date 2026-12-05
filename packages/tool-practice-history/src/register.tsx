import type { ToolPlugin } from '@kitbag/core-plugin-api';
import type { ComponentType } from 'react';

import {
  PracticeHistoryContext,
  toolOf,
  type PracticeHistoryHost,
} from './context.ts';
import { manifest } from './manifest.ts';
import { PracticeHistoryScreen } from './screen/PracticeHistoryScreen.tsx';
import { SessionDetailScreen } from './screen/SessionDetailScreen.tsx';

export interface PracticeHistoryPlugin extends ToolPlugin {
  readonly screens: {
    readonly history: ComponentType;
    readonly session: ComponentType;
  };
}

export function register(host: PracticeHistoryHost): PracticeHistoryPlugin {
  const { id, name, icon, routes } = manifest;
  const tool = toolOf(host);
  function HistoryRoute() {
    return (
      <PracticeHistoryContext.Provider value={tool}>
        <PracticeHistoryScreen />
      </PracticeHistoryContext.Provider>
    );
  }
  function SessionRoute() {
    return (
      <PracticeHistoryContext.Provider value={tool}>
        <SessionDetailScreen />
      </PracticeHistoryContext.Provider>
    );
  }
  return {
    id,
    name,
    icon,
    routes: [
      { path: routes.home, screen: HistoryRoute },
      { path: routes.session, screen: SessionRoute },
    ],
    screens: { history: HistoryRoute, session: SessionRoute },
  };
}
