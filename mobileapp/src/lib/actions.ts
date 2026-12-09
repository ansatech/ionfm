import { useCallback, useEffect, useState } from 'react';

import { api } from './api';
import { useData } from './data';
import { todayYmd } from './format';
import { sendPing } from './location';
import type { Visit } from './types';
import { activeOther, isQuote, vState } from './visit';

/** Re-renders every 30 seconds so running timers move. */
export function useNow(ms = 30000) {
  const [n, setN] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setN(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return n;
}

export function useVisitActions() {
  const { clock, schedules, loadSchedule, showToast, myEngineerId } = useData();
  const [busy, setBusy] = useState<string | null>(null);

  const guard = useCallback(
    (v: Visit) => {
      if (!clock || clock.clockedOffAt) {
        showToast(clock?.clockedOffAt ? 'You have clocked off for today' : 'Clock on first, from the Schedule page');
        return false;
      }
      const other = activeOther(schedules[todayYmd()]?.visits || [], v);
      if (other) {
        showToast(`Finish job ${other.job.jobNumber} first`);
        return false;
      }
      return true;
    },
    [clock, schedules, showToast],
  );

  const startTravel = useCallback(
    async (v: Visit) => {
      const s = vState(v);
      if (s === 'travel') {
        showToast('Tap On site when you get there');
        return;
      }
      if (s !== 'booked' || !guard(v)) return;
      setBusy(`travel${v.id}`);
      try {
        await api.travel(v.id);
        showToast('Travel started. Drive safe');
        if (myEngineerId && v.engineerId === myEngineerId) void sendPing('travel', { jobId: v.jobId, engineerId: myEngineerId });
        await loadSchedule(v.date);
      } catch (e) {
        showToast((e as Error).message);
      } finally {
        setBusy(null);
      }
    },
    [guard, showToast, loadSchedule, myEngineerId],
  );

  const arrive = useCallback(
    async (v: Visit) => {
      const s = vState(v);
      if (s === 'onsite') {
        showToast('Finish the visit with Complete job at the bottom');
        return;
      }
      if (s === 'done' || !guard(v)) return;
      setBusy(`arrive${v.id}`);
      try {
        await api.arrive(v.id);
        showToast(isQuote(v) ? 'Arrived. Site visit started' : 'Arrived. Job is now in progress');
        if (myEngineerId && v.engineerId === myEngineerId) void sendPing('arrive', { jobId: v.jobId, engineerId: myEngineerId });
        await loadSchedule(v.date);
      } catch (e) {
        showToast((e as Error).message);
      } finally {
        setBusy(null);
      }
    },
    [guard, showToast, loadSchedule, myEngineerId],
  );

  return { startTravel, arrive, busy };
}
