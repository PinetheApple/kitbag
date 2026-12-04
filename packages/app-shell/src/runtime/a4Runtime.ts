import { getKitbagCommands } from '@kitbag/core-native';
import { a4Store, configureA4Commands } from '@kitbag/core-state';

configureA4Commands({
  tunerSetA4: (hz) => getKitbagCommands().tunerSetA4(hz),
});
void a4Store.getState().push();
