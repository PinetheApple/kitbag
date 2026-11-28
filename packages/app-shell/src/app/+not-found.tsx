import { Redirect } from 'expo-router';

import { HOME_ROUTE } from '@/home/toolRoutes';

export default function NotFoundRoute() {
  return <Redirect href={HOME_ROUTE} />;
}
