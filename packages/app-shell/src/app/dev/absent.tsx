import { setAbsentPlayers } from '@kitbag/core-state';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { absentPlayers, setDevAbsentKinds } from '@/home/absentPlayers';
import { useAbsentTools } from '@/home/useHomeTools';

import NotFoundRoute from '../+not-found';

export default function DevAbsentRoute() {
  const { kinds = '' } = useLocalSearchParams<{ kinds?: string }>();
  const absent = useAbsentTools();
  useEffect(() => {
    if (!__DEV__) return;
    setDevAbsentKinds(kinds);
    setAbsentPlayers(absentPlayers(absent));
  }, [kinds, absent]);
  return <NotFoundRoute />;
}
