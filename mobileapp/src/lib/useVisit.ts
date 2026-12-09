import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';

import { useData } from './data';
import { todayYmd } from './format';

/** The visit named in the route (id, and the day it is on). Loads that day if needed. */
export function useVisit() {
  const p = useLocalSearchParams<{ id: string; date?: string }>();
  const id = Number(p.id);
  const date = typeof p.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : todayYmd();
  const { findVisit, schedules, loadSchedule, loading } = useData();
  const v = findVisit(id);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (v || tried || loading[date]) return;
    setTried(true);
    void loadSchedule(date);
  }, [v, tried, date, loading, loadSchedule]);

  return { v, id, date, missing: !v && (tried || !!schedules[date]) && !loading[date] };
}
