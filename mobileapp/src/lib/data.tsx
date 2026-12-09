import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { api } from './api';
import { useAuth } from './auth';
import { todayYmd } from './format';
import { locationDenied, sendPing } from './location';
import { getItem, setItem } from './storage';
import type { ClockEntry, Engineer, MeInfo, Schedule, Visit } from './types';

export interface Draft {
  st: string;
  parts: string;
  cname: string;
  csig: string | null;
  esig: string | null;
  enote: string;
  note: string;
  err: boolean;
}

export const emptyDraft = (v?: Visit): Draft => ({
  st: '',
  parts: v?.partsNeeded || '',
  cname: v?.customerName || '',
  csig: null,
  esig: null,
  enote: v?.officeOnlyNote || '',
  note: v?.workCarriedOut || '',
  err: false,
});

interface DataValue {
  date: string;
  setDate: (d: string) => void;
  schedules: Record<string, Schedule | undefined>;
  loading: Record<string, boolean>;
  errors: Record<string, string | undefined>;
  loadSchedule: (date: string) => Promise<Schedule | null>;
  findVisit: (id: number) => Visit | undefined;
  /** Other engineers booked on the same job that day, by job id. */
  others: Record<string, Record<number, string[]> | undefined>;

  engineers: Engineer[];
  viewEngineerId: number | null;
  setViewEngineerId: (id: number | null) => void;
  canPickEngineer: boolean;
  engineerId: number | null;
  /** The signed-in user's own engineer id, for tracker pings. */
  myEngineerId: number | null;

  clock: ClockEntry | null;
  refreshClock: () => Promise<void>;
  setClock: (c: ClockEntry | null) => void;

  me: MeInfo | null;
  loadMe: () => Promise<MeInfo | null>;

  drafts: Record<number, Draft | undefined>;
  setDraft: (visitId: number, patch: Partial<Draft>, base?: Visit) => void;
  clearDraft: (visitId: number) => void;

  toast: string;
  showToast: (m: string) => void;
}

const DataContext = createContext<DataValue | null>(null);
const VIEW_KEY = 'ionfm_mobile_view_engineer';

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [date, setDate] = useState(todayYmd());
  const [schedules, setSchedules] = useState<Record<string, Schedule | undefined>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [others, setOthers] = useState<Record<string, Record<number, string[]> | undefined>>({});
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [viewEngineerId, setViewState] = useState<number | null>(user?.engineerId ?? null);
  const [viewReady, setViewReady] = useState(!!user?.engineerId);
  const [clock, setClock] = useState<ClockEntry | null>(null);
  const [me, setMe] = useState<MeInfo | null>(null);
  const [drafts, setDrafts] = useState<Record<number, Draft | undefined>>({});
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canPickEngineer = !user?.engineerId && ['DIRECTOR', 'OFFICE'].includes(user?.role || '');

  useEffect(() => {
    if (user?.engineerId) return;
    let live = true;
    (async () => {
      const saved = await getItem(VIEW_KEY);
      if (live && saved && Number(saved)) setViewState(Number(saved));
      if (live) setViewReady(true);
      try {
        const list = await api.engineers();
        if (live) setEngineers(list);
      } catch {
        // the picker just stays empty
      }
    })();
    return () => {
      live = false;
    };
  }, [user?.engineerId]);

  const setViewEngineerId = useCallback((id: number | null) => {
    setViewState(id);
    setSchedules({});
    setOthers({});
    setMe(null);
    void setItem(VIEW_KEY, id ? String(id) : null);
  }, []);

  const loadOthers = useCallback(async (d: string, engId: number | null | undefined) => {
    try {
      const vs = await api.dayVisits(d);
      const map: Record<number, string[]> = {};
      for (const v of vs) {
        if (v.engineerId === engId || v.outcome === 'Cancelled' || !v.engineer) continue;
        const L = (map[v.jobId] = map[v.jobId] || []);
        if (!L.includes(v.engineer.name)) L.push(v.engineer.name);
      }
      setOthers((o) => ({ ...o, [d]: map }));
    } catch {
      // optional extra; ignore
    }
  }, []);

  const loadSchedule = useCallback(
    async (d: string) => {
      setLoading((l) => ({ ...l, [d]: true }));
      try {
        const s = await api.schedule(d, viewEngineerId);
        s.visits.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
        setSchedules((m) => ({ ...m, [d]: s }));
        setErrors((e) => ({ ...e, [d]: undefined }));
        void loadOthers(d, s.engineer?.id);
        return s;
      } catch (e) {
        setErrors((er) => ({ ...er, [d]: (e as Error).message }));
        return null;
      } finally {
        setLoading((l) => ({ ...l, [d]: false }));
      }
    },
    [viewEngineerId, loadOthers],
  );

  const refreshClock = useCallback(async () => {
    try {
      setClock((await api.clockToday()) || null);
    } catch {
      // keep the last known state
    }
  }, []);

  const loadMe = useCallback(async () => {
    try {
      const m = await api.mobileMe(viewEngineerId);
      setMe(m);
      return m;
    } catch {
      return null;
    }
  }, [viewEngineerId]);

  useEffect(() => {
    if (!viewReady) return;
    void loadSchedule(todayYmd());
    void refreshClock();
  }, [viewReady, loadSchedule, refreshClock]);

  const findVisit = useCallback(
    (id: number) => {
      for (const s of Object.values(schedules)) {
        const v = s?.visits.find((q) => q.id === id);
        if (v) return v;
      }
      return undefined;
    },
    [schedules],
  );

  const setDraft = useCallback((visitId: number, patch: Partial<Draft>, base?: Visit) => {
    setDrafts((m) => ({ ...m, [visitId]: { ...(m[visitId] || emptyDraft(base)), ...patch } }));
  }, []);
  const clearDraft = useCallback((visitId: number) => {
    setDrafts((m) => {
      const n = { ...m };
      delete n[visitId];
      return n;
    });
  }, []);

  const showToast = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2600);
  }, []);

  // Live position for the office tracker while clocked on: every 2 minutes when travelling, else every 5.
  const today = schedules[todayYmd()];
  const clockedOn = !!clock && !clock.clockedOffAt;
  const travelling = today?.visits.find((v) => v.travelStartedAt && !v.arrivedAt && !v.leftAt);
  const onsite = today?.visits.find((v) => v.arrivedAt && !v.leftAt);
  const trackEng = today?.engineer?.id;
  const trackJob = (travelling || onsite)?.jobId;
  const trackEvent = travelling ? 'travel' : onsite ? 'onsite' : 'checkin';
  const warned = useRef(false);
  useEffect(() => {
    // Only an engineer's own schedule drives their van on the tracker (office users viewing a day are not tracked).
    if (!clockedOn || !user?.engineerId || trackEng !== user.engineerId) return;
    let live = true;
    const tick = async () => {
      await sendPing(trackEvent, { jobId: trackJob, engineerId: trackEng });
      if (live && locationDenied() && !warned.current) {
        warned.current = true;
        showToast('Location is off, so the office tracker cannot show your van');
      }
    };
    void tick();
    const t = setInterval(() => void tick(), trackEvent === 'travel' ? 120000 : 300000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [clockedOn, trackEvent, trackJob, trackEng, user?.engineerId, showToast]);

  const engineerId = schedules[todayYmd()]?.engineer?.id ?? Object.values(schedules).find((s) => s?.engineer)?.engineer?.id ?? viewEngineerId ?? null;

  const value = useMemo<DataValue>(
    () => ({
      date,
      setDate,
      schedules,
      loading,
      errors,
      loadSchedule,
      findVisit,
      others,
      engineers,
      viewEngineerId,
      setViewEngineerId,
      canPickEngineer,
      engineerId,
      myEngineerId: user?.engineerId ?? null,
      clock,
      refreshClock,
      setClock,
      me,
      loadMe,
      drafts,
      setDraft,
      clearDraft,
      toast,
      showToast,
    }),
    [date, schedules, loading, errors, loadSchedule, findVisit, others, engineers, viewEngineerId, setViewEngineerId, canPickEngineer, engineerId, user?.engineerId, clock, refreshClock, me, loadMe, drafts, setDraft, clearDraft, toast, showToast],
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const v = useContext(DataContext);
  if (!v) throw new Error('useData outside DataProvider');
  return v;
}
