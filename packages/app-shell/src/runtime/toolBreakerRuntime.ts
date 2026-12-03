import { forgetToolDeaths, toolStartState } from '@kitbag/core-native';
import {
  configureToolBreaker,
  followToolBreakerResets,
  getToolBreakerStore,
  getToolInstallStore,
  getToolsStore,
} from '@kitbag/core-state';

configureToolBreaker({
  startState: toolStartState,
  forgetDeaths: forgetToolDeaths,
});

followToolBreakerResets(
  getToolBreakerStore(),
  getToolsStore(),
  getToolInstallStore(),
);
