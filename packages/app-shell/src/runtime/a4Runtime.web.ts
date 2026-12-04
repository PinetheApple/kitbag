import { KB_RESULT } from '@kitbag/core-native';
import { a4Store, configureA4Commands } from '@kitbag/core-state';

configureA4Commands({
  tunerSetA4: () => Promise.resolve(KB_RESULT.KB_OK),
});
void a4Store.getState().push();
