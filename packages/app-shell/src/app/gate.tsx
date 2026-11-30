import { GateScreen } from '@/gate/GateScreen';

import NotFoundRoute from './+not-found';

export default function GateRoute() {
  return __DEV__ ? <GateScreen /> : <NotFoundRoute />;
}
