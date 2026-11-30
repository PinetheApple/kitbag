import {
  isNotificationListenerEnabled,
  mediaSessionCommand,
  openNotificationListenerSettings,
  rearmMediaSessions,
  subscribeMediaSessions,
} from '@kitbag/core-native';
import {
  configureMediaSessions,
  getMediaSessionsStore,
  type SessionChooser,
} from '@kitbag/core-state';

import { onAppForeground } from './appState.ts';
import { listenerExplainerFlag } from './listenerExplainerFlag';

export function startMediaSessions(choose: SessionChooser) {
  configureMediaSessions({
    source: {
      subscribe: subscribeMediaSessions,
      command: mediaSessionCommand,
      listenerEnabled: isNotificationListenerEnabled,
      openListenerSettings: openNotificationListenerSettings,
      rearm: rearmMediaSessions,
    },
    choose,
    explainerDeclined: listenerExplainerFlag,
  });
  onAppForeground(() => {
    void getMediaSessionsStore().getState().refresh();
  });
}
