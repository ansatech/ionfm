import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, FileText, Lock, X } from 'lucide-react';
import { api, type Engineer, type Job } from '../../lib/api';
import { PRIORITY_META, STATUS_META, TYPE_META, type JobStatus, type JobType } from '../../lib/constants';

/* ---------- types ---------- */
interface BoardVisit {
  id: number;
  jobId: number;
  engineerId: number;
  date: string;
  startTime: string;
  endTime: string;
  outcome: string;
  job: {
    id: number;
    jobNumber: number;
    name: string;
    type: JobType;
    status: JobStatus;
    client: { name: string };
    site: { name: string; address?: string | null; postcode?: string | null };
  };
}

interface Pending {
  key: string;
  id?: number; // existing visit id (already booked on this job)
  engineerId: number;
  date: string;
  start: string;
  end: string;
}

interface Draw {
  d0: string;
  d1: string;
  dLastWk: string;
  s: number;
  e: number;
}

/* ---------- diary constants (prototype: 30 min = 22px, 00:00 to 24:00) ---------- */
const ROWH = 22;
const T0M = 0;
const T1M = 24 * 60;
const DEFAULT_DUR = 120;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
const toHM = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromYmd = (s: string) => new Date(`${s}T12:00:00`);
function weekStart(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const ord = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
const isWE = (date: string) => {
  const x = fromYmd(date).getDay();
  return x === 0 || x === 6;
};
const sameDay = (a: Date, b: Date) => ymd(a) === ymd(b);
const dlab = (d: Date) => `${DAYS[d.getDay()]} ${ord(d.getDate())} ${MON[d.getMonth()]}`;
const schedLabel = dlab;
const firstName = (n?: string) => (n || '').split(' ')[0];
const initials = (n?: string) =>
  (n || '')
    .split(' ')
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';
const typeCls = (t: JobType) => t.toLowerCase();

let keySeq = 0;
const newKey = () => `n${Date.now()}_${keySeq++}`;

/* ---------- component ---------- */
export interface ScheduleModalJob {
  id: number;
  jobNumber: number | string;
  name: string;
  type: JobType;
  category?: string;
  priority: number;
  targetAt?: string | null;
  noTarget?: boolean;
  ramsRequired?: boolean;
  ramsSent?: boolean;
  client: { name: string };
  site: { name: string; address?: string | null; postcode?: string | null };
  assignments?: { engineerId: number }[];
  visits?: Job['visits'];
}

export function ScheduleJobModal({
  open,
  job,
  engineers,
  onClose,
  onBooked,
  onConfirmPending,
}: {
  open: boolean;
  job: ScheduleModalJob;
  engineers: Engineer[];
  onClose: () => void;
  onBooked: (msg: string) => void;
  onConfirmPending?: (visits: { engineerId: number; date: string; start: string; end: string }[]) => Promise<void> | void;
}) {
  const [week, setWeek] = useState<Date>(() => weekStart(new Date()));
  const [engId, setEngId] = useState<number | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [board, setBoard] = useState<Map<number, BoardVisit>>(new Map());
  const [loadedWeeks, setLoadedWeeks] = useState<Set<string>>(new Set());
  const [ignoreClash, setIgnoreClash] = useState(false);
  const [ramsAsk, setRamsAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [toast, setToast] = useState('');
  const [draw, setDraw] = useState<Draw | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const drawRef = useRef<Draw | null>(null);
  const dragRef = useRef<{ kind: 'card' } | { kind: 'pend'; key: string; offsetMin: number } | null>(null);
  const hoverSwitch = useRef<{ id: number; t: number } | null>(null);
  const toastT = useRef<number>(0);

  const engById = useMemo(() => new Map(engineers.map((e) => [e.id, e])), [engineers]);
  const staff = useMemo(() => engineers.filter((e) => !e.isSubcontractor), [engineers]);
  const subs = useMemo(() => engineers.filter((e) => e.isSubcontractor), [engineers]);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastT.current);
    toastT.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  /* ----- load visits for a week (cached) ----- */
  const loadWeek = useCallback(
    async (ws: Date, force = false) => {
      const k = ymd(ws);
      if (!force && loadedWeeks.has(k)) return;
      try {
        const list = await api<BoardVisit[]>(`/jobs/visits/list?from=${k}&to=${ymd(addDays(ws, 6))}`);
        setBoard((prev) => {
          const next = new Map(prev);
          list.forEach((v) => next.set(v.id, v));
          return next;
        });
        setLoadedWeeks((prev) => new Set(prev).add(k));
      } catch {
        /* diary still usable without other visits */
      }
    },
    [loadedWeeks],
  );

  /* ----- init when opened ----- */
  useEffect(() => {
    if (!open) return;
    const booked = (job.visits || []).filter((v) => v.outcome === 'Booked');
    const p: Pending[] = booked
      .map((v) => ({ key: `v${v.id}`, id: v.id, engineerId: v.engineerId, date: v.date, start: v.startTime, end: v.endTime }))
      .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    setPending(p);
    setSel(new Set());
    setIgnoreClash(false);
    setRamsAsk(false);
    setErr('');
    setBoard(new Map());
    setLoadedWeeks(new Set());
    const ws = weekStart(p[0] ? fromYmd(p[0].date) : new Date());
    setWeek(ws);
    const firstEng =
      p[0]?.engineerId ?? job.assignments?.[0]?.engineerId ?? staff[0]?.id ?? engineers[0]?.id ?? null;
    setEngId(firstEng);
    // scroll to 07:00
    requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = ((7 * 60 - T0M) / 30) * ROWH - 4;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open) loadWeek(week);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, week, loadedWeeks.size === 0]);

  useEffect(() => {
    if (!engId && engineers.length) setEngId(staff[0]?.id ?? engineers[0].id);
  }, [engineers, engId, staff]);

  /* ----- esc to close ----- */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const days = useMemo(() => [...Array(7)].map((_, i) => addDays(week, i)), [week]);
  const dayKeys = useMemo(() => days.map(ymd), [days]);
  const hours = useMemo(() => {
    const h: number[] = [];
    for (let m = T0M; m < T1M; m += 30) h.push(m);
    return h;
  }, []);
  const today = new Date();
  const wkLabel = `${ord(days[0].getDate())} ${MON[days[0].getMonth()]} to ${ord(days[6].getDate())} ${MON[days[6].getMonth()]}`;

  /* other visits on the board (not this job) */
  const others = useMemo(() => [...board.values()].filter((v) => v.jobId !== job.id), [board, job.id]);
  /* this job's visits that are no longer movable (travelling, completed...) */
  const fixedOwn = useMemo(
    () => (job.visits || []).filter((v) => v.outcome !== 'Booked'),
    [job.visits],
  );

  const clashes = useMemo(() => {
    const out: { p: Pending; x: BoardVisit }[] = [];
    pending.forEach((p) => {
      others
        .filter(
          (x) =>
            x.engineerId === p.engineerId &&
            x.date === p.date &&
            toMin(x.startTime) < toMin(p.end) &&
            toMin(p.start) < toMin(x.endTime),
        )
        .forEach((x) => out.push({ p, x }));
    });
    return out;
  }, [pending, others]);

  const absenceOn = (eid: number, date: string) =>
    (engById.get(eid)?.absences || []).filter((a) => a.date === date);

  /* ----- pending helpers ----- */
  const addPending = useCallback(
    (eid: number, date: string, start: string, end: string) => {
      setPending((prev) => {
        const ex = prev.find((p) => p.engineerId === eid && p.date === date);
        if (ex) return prev.map((p) => (p === ex ? { ...p, start, end } : p));
        return [...prev, { key: newKey(), engineerId: eid, date, start, end }];
      });
      setIgnoreClash(false);
    },
    [],
  );

  function minsAt(col: Element, clientY: number, snap = 30) {
    const r = col.getBoundingClientRect();
    const y = clientY - r.top;
    return Math.min(T1M - 30, Math.max(T0M, T0M + Math.floor(((y / ROWH) * 30) / snap) * snap));
  }

  /* ----- click & drag to draw in the diary ----- */
  function drawDates(d: Draw): string[] {
    if (isWE(d.d0)) return [d.d0];
    let a = fromYmd(d.d0);
    let b = fromYmd(isWE(d.d1) ? d.dLastWk : d.d1);
    if (b < a) [a, b] = [b, a];
    const out: string[] = [];
    for (const x = new Date(a); x <= b; x.setDate(x.getDate() + 1)) {
      if (x.getDay() % 6) out.push(ymd(x));
    }
    return out;
  }

  function onColPointerDown(e: React.PointerEvent<HTMLDivElement>, date: string) {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('.sjm-dt')) return;
    e.preventDefault();
    const m = minsAt(e.currentTarget, e.clientY);
    const d: Draw = { d0: date, d1: date, dLastWk: date, s: m, e: m + 60 };
    drawRef.current = d;
    setDraw(d);
  }

  useEffect(() => {
    if (!draw) return;
    const move = (e: PointerEvent) => {
      const cur = drawRef.current;
      if (!cur) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const col = el?.closest?.('.sjm [data-col]') as HTMLElement | null;
      const any =
        col ||
        (document.querySelector(`.sjm [data-col="${cur.d1}"]`) as HTMLElement | null) ||
        (document.querySelector('.sjm [data-col]') as HTMLElement | null);
      const next = { ...cur };
      if (any) next.e = Math.max(next.s + 30, minsAt(any, e.clientY) + 30);
      if (col && !isWE(cur.d0)) {
        next.d1 = col.dataset.col!;
        if (!isWE(col.dataset.col!)) next.dLastWk = col.dataset.col!;
      }
      // auto-scroll near the edges
      const sc = scrollRef.current;
      if (sc) {
        const r = sc.getBoundingClientRect();
        if (e.clientY > r.bottom - 30) sc.scrollTop += 12;
        else if (e.clientY < r.top + 40) sc.scrollTop -= 12;
      }
      drawRef.current = next;
      setDraw(next);
    };
    const up = () => {
      const cur = drawRef.current;
      drawRef.current = null;
      setDraw(null);
      if (!cur || !engId) return;
      const dates = drawDates(cur);
      dates.forEach((dt) => addPending(engId, dt, toHM(cur.s), toHM(Math.min(cur.e, T1M - 1))));
      const eng = engById.get(engId);
      flash(
        `${eng?.name || 'Engineer'} booked ${dates.length > 1 ? `${dates.length} days` : schedLabel(fromYmd(dates[0]))}, ${toHM(cur.s)} to ${toHM(Math.min(cur.e, T1M - 1))}`,
      );
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draw !== null]);

  /* ----- HTML5 drag: job card / pending tile into a day ----- */
  function onColDrop(e: React.DragEvent<HTMLDivElement>, date: string) {
    e.preventDefault();
    setOverCol(null);
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || !engId) return;
    if (d.kind === 'card') {
      const s = minsAt(e.currentTarget, e.clientY);
      const en = Math.min(T1M - 30, s + DEFAULT_DUR);
      addPending(engId, date, toHM(s), toHM(en));
      flash(`${engById.get(engId)?.name || 'Engineer'} booked ${schedLabel(fromYmd(date))}, ${toHM(s)} to ${toHM(en)}`);
    } else {
      const p = pending.find((x) => x.key === d.key);
      if (!p) return;
      const dur = toMin(p.end) - toMin(p.start);
      const s = Math.max(T0M, minsAt(e.currentTarget, e.clientY - (d.offsetMin / 30) * ROWH));
      const en = Math.min(T1M - 1, s + dur);
      setPending((prev) =>
        prev
          .filter((x) => !(x.key !== p.key && x.engineerId === engId && x.date === date))
          .map((x) => (x.key === p.key ? { ...x, engineerId: engId, date, start: toHM(s), end: toHM(en) } : x)),
      );
      setIgnoreClash(false);
    }
  }

  function engHover(id: number) {
    if (!dragRef.current) return;
    if (hoverSwitch.current?.id === id) return;
    if (hoverSwitch.current) window.clearTimeout(hoverSwitch.current.t);
    hoverSwitch.current = {
      id,
      t: window.setTimeout(() => {
        hoverSwitch.current = null;
        setEngId(id);
      }, 450),
    };
  }

  /* ----- book ----- */
  async function confirmBook(markRams = false) {
    if (job.ramsRequired && !job.ramsSent && !ramsAsk && !markRams) {
      setRamsAsk(true);
      return;
    }
    setBusy(true);
    setErr('');
    try {
      if (onConfirmPending) {
        await onConfirmPending(pending.map((p) => ({ engineerId: p.engineerId, date: p.date, start: p.start, end: p.end })));
        const names = [...new Set(pending.map((p) => engById.get(p.engineerId)?.name).filter(Boolean))];
        onBooked(names.length ? `Booked ${names.join(' and ')}` : 'Schedule updated');
        return;
      }
      if (markRams) {
        await api(`/jobs/${job.id}`, { method: 'PATCH', body: JSON.stringify({ ramsSent: true }) });
      }
      const original = new Map((job.visits || []).filter((v) => v.outcome === 'Booked').map((v) => [v.id, v]));
      const keep = new Set(pending.filter((p) => p.id).map((p) => p.id!));
      // removed
      for (const id of original.keys()) {
        if (!keep.has(id)) await api(`/jobs/${job.id}/visits/${id}`, { method: 'DELETE' });
      }
      // moved
      for (const p of pending.filter((x) => x.id)) {
        const o = original.get(p.id!);
        if (!o) continue;
        if (o.engineerId !== p.engineerId || o.date !== p.date || o.startTime !== p.start || o.endTime !== p.end) {
          await api(`/jobs/${job.id}/visits/${p.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ engineerId: p.engineerId, date: p.date, startTime: p.start, endTime: p.end }),
          });
        }
      }
      // new
      for (const p of pending.filter((x) => !x.id)) {
        await api(`/jobs/${job.id}/visits`, {
          method: 'POST',
          body: JSON.stringify({ engineerIds: [p.engineerId], date: p.date, startTime: p.start, endTime: p.end }),
        });
      }
      const names = [...new Set(pending.map((p) => engById.get(p.engineerId)?.name).filter(Boolean))];
      onBooked(names.length ? `Booked ${names.join(' and ')}` : 'Schedule updated');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Booking failed');
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  const eng = engId ? engById.get(engId) : undefined;
  const inWeek = (date: string) => dayKeys.includes(date);
  const origBooked = (job.visits || []).filter((v) => v.outcome === 'Booked');
  const changed =
    pending.length !== origBooked.length ||
    pending.some((p) => {
      if (!p.id) return true;
      const o = origBooked.find((v) => v.id === p.id);
      return !o || o.engineerId !== p.engineerId || o.date !== p.date || o.startTime !== p.start || o.endTime !== p.end;
    });
  const bookLabel = pending.length > 1 ? `Book ${pending.length} visits` : 'Book visit';
  const pri = PRIORITY_META[job.priority];
  const siteLine = [job.site.name, job.site.address, job.site.postcode].filter(Boolean).join(', ');

  /* tile layout: lane overlapping visits side by side */
  type Item = { kind: 'other'; v: BoardVisit } | { kind: 'fixed'; v: NonNullable<Job['visits']>[number] } | { kind: 'mine'; p: Pending };
  const itemStart = (it: Item) => toMin(it.kind === 'mine' ? it.p.start : it.v.startTime);
  const itemEnd = (it: Item) => toMin(it.kind === 'mine' ? it.p.end : it.v.endTime);
  function lanes(items: Item[]) {
    items.sort((a, b) => itemStart(a) - itemStart(b));
    const out: { it: Item; l: number; n: number }[] = [];
    let cluster: { it: Item; l: number }[] = [];
    let end = -1;
    const flush = () => {
      const lanesEnd: number[] = [];
      cluster.forEach((c) => {
        let l = lanesEnd.findIndex((e) => e <= itemStart(c.it));
        if (l < 0) {
          l = lanesEnd.length;
          lanesEnd.push(0);
        }
        lanesEnd[l] = itemEnd(c.it);
        c.l = l;
      });
      cluster.forEach((c) => out.push({ ...c, n: lanesEnd.length }));
      cluster = [];
    };
    items.forEach((it) => {
      if (itemStart(it) >= end && cluster.length) flush();
      cluster.push({ it, l: 0 });
      end = Math.max(end, itemEnd(it));
    });
    if (cluster.length) flush();
    return out;
  }

  function tileStyle(s: number, e: number, l: number, n: number): React.CSSProperties {
    const top = ((s - T0M) / 30) * ROWH;
    const h = Math.max(ROWH, ((e - s) / 30) * ROWH - 2);
    const st: React.CSSProperties = { top: top + 1, height: h };
    if (n > 1) {
      st.left = `calc(3px + (100% - 6px) * ${l} / ${n})`;
      st.right = 'auto';
      st.width = `calc((100% - 6px) / ${n} - 2px)`;
    }
    return st;
  }

  const engCol = (title: string, list: Engineer[]) => (
    <div className="sjm-box sjm-ecol">
      <h4>{title}</h4>
      {list.length === 0 && <div className="sjm-empty">None set up</div>}
      {list.map((e) => {
        const n = others.filter((x) => x.engineerId === e.id && inWeek(x.date)).length;
        const onJob = pending.some((p) => p.engineerId === e.id);
        const on = engId === e.id;
        return (
          <button
            key={e.id}
            type="button"
            className={`sjm-engr ${on ? 'on' : ''}`}
            title={e.name}
            onClick={() => setEngId(e.id)}
            onDragOver={(ev) => {
              ev.preventDefault();
              engHover(e.id);
            }}
          >
            <span className={`sjm-av ${e.isSubcontractor ? 'sub' : ''}`} style={{ background: e.avatarColor }}>
              {initials(e.name)}
            </span>
            <span className="grow">
              <b>{e.name}</b>
              <small>{onJob ? 'On this job' : `${n} this week`}</small>
            </span>
            {on && <Check className="w-4 h-4 text-[var(--limeInk)]" />}
          </button>
        );
      })}
    </div>
  );

  const ghostDates = draw ? drawDates(draw) : [];

  return (
    <div className="fixed inset-0 z-50 bg-[#20221E]/40 flex items-start justify-center px-4 py-[3vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sjm" role="dialog" aria-modal="true" aria-labelledby="sjmT">
        {/* header */}
        <div className="sjm-h">
          <div className="grow">
            <h2 id="sjmT">Schedule job</h2>
            <p>
              Drag the job card into an engineer's diary, or click and drag in the diary. Drag across Monday to Friday to
              book several days, and use the arrows to carry on into the next week. Drag a booked visit to move it.
            </p>
          </div>
          <button type="button" className="sjm-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="sjm-btn go"
            disabled={busy || !changed}
            onClick={() => confirmBook()}
          >
            <Check className="w-4 h-4" />
            {busy ? 'Booking…' : pending.length === 0 && origBooked.length ? 'Save' : bookLabel}
          </button>
        </div>

        {err && <div className="sjm-err">{err}</div>}

        {clashes.length > 0 && !ignoreClash && (
          <div className="sjm-clashw">
            <div className="sjm-clash">
              <div className="clh">
                <AlertTriangle className="w-4 h-4" />
                <b>{clashes.length === 1 ? '1 clash' : `${clashes.length} clashes`} with other visits</b>
                <button type="button" className="sjm-btn sm" onClick={() => setIgnoreClash(true)}>
                  Ignore
                </button>
              </div>
              {clashes.map(({ p, x }, i) => (
                <div className="cli" key={i}>
                  <span className="clw">
                    {engById.get(p.engineerId)?.name}, {schedLabel(fromYmd(x.date))}, {x.startTime} to {x.endTime}
                  </span>
                  <span className="clj">
                    {x.job.jobNumber} - {x.job.name}
                    {x.job.site?.name ? `, ${x.job.site.name}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {ramsAsk && (
          <div className="sjm-rams">
            <FileText className="w-4 h-4 shrink-0" />
            <span>
              <b>RAMS are required before attendance.</b> Have they been sent to the client?
            </span>
            <button type="button" className="sjm-btn sm" disabled={busy} onClick={() => confirmBook(true)}>
              Yes, mark as sent
            </button>
            <button
              type="button"
              className="sjm-btn sm ghost"
              disabled={busy}
              onClick={() => confirmBook(false)}
            >
              Book anyway
            </button>
          </div>
        )}

        <div className="sjm-b">
          {/* left column */}
          <div className="sjm-l">
            <div
              className="sjm-jcard"
              draggable
              title="Drag into an engineer's diary"
              onDragStart={(e) => {
                dragRef.current = { kind: 'card' };
                e.dataTransfer.setData('text/plain', 'jcard');
                e.dataTransfer.effectAllowed = 'copy';
              }}
              onDragEnd={() => {
                dragRef.current = null;
                setOverCol(null);
              }}
            >
              <div className="jc1">
                <span className={`sjm-ttag ${typeCls(job.type)}`}>{TYPE_META[job.type]?.label || job.type}</span>
                <b className="jcno num">{job.jobNumber}</b>
                {job.type !== 'QUOTE' && job.category && <span className="jccat">{job.category}</span>}
              </div>
              {job.type === 'QUOTE' && job.name && <span className="jcname">{job.name}</span>}
              <span className="jccl">{job.client.name}</span>
              {siteLine && <div className="jcaddr">{siteLine}</div>}
              {job.type !== 'PROJECT' && job.type !== 'QUOTE' && job.targetAt && !job.noTarget && (
                <div className="jc2">
                  {job.type !== 'SERVICE' && pri && <span className={`prb p${job.priority}`}>{pri.label}</span>}
                  <span className="jcdue">
                    {job.type === 'SERVICE' ? 'Service due' : 'Due'} {schedLabel(new Date(job.targetAt))}
                  </span>
                </div>
              )}
            </div>

            {pending.length > 0 && (
              <div className="sjm-box">
                <div className="sjm-bh">
                  <label className="selall">
                    <input
                      type="checkbox"
                      checked={sel.size > 0 && sel.size === pending.length}
                      onChange={(e) => setSel(e.target.checked ? new Set(pending.map((p) => p.key)) : new Set())}
                    />
                    <span>Booked for this job</span>
                  </label>
                  {sel.size > 0 && (
                    <button
                      type="button"
                      className="sjm-btn sm red"
                      onClick={() => {
                        const n = sel.size;
                        setPending((prev) => prev.filter((p) => !sel.has(p.key)));
                        setSel(new Set());
                        flash(`${n} visit${n > 1 ? 's' : ''} removed`);
                      }}
                    >
                      <X className="w-3.5 h-3.5" />
                      Remove {sel.size}
                    </button>
                  )}
                </div>
                {[...pending]
                  .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
                  .map((p) => {
                    const e = engById.get(p.engineerId);
                    return (
                      <div
                        key={p.key}
                        className={`sjm-pb ${sel.has(p.key) ? 'psel' : ''}`}
                        onClick={(ev) => {
                          if ((ev.target as HTMLElement).closest('input,button')) return;
                          setEngId(p.engineerId);
                          setWeek(weekStart(fromYmd(p.date)));
                          requestAnimationFrame(() => {
                            if (scrollRef.current)
                              scrollRef.current.scrollTop = Math.max(0, ((toMin(p.start) - T0M) / 30) * ROWH - 60);
                          });
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={sel.has(p.key)}
                          aria-label="Select this visit"
                          onChange={() =>
                            setSel((prev) => {
                              const n = new Set(prev);
                              if (n.has(p.key)) n.delete(p.key);
                              else n.add(p.key);
                              return n;
                            })
                          }
                        />
                        <span className={`sjm-av ${e?.isSubcontractor ? 'sub' : ''}`} style={{ background: e?.avatarColor }}>
                          {initials(e?.name)}
                        </span>
                        <div className="grow">
                          <b>
                            {firstName(e?.name)}, {schedLabel(fromYmd(p.date))}
                          </b>
                          <small>
                            {p.start} to {p.end}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="sjm-iconb"
                          aria-label="Remove"
                          onClick={() => {
                            setPending((prev) => prev.filter((x) => x.key !== p.key));
                            setSel(new Set());
                          }}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
              </div>
            )}

            {engCol('Engineers', staff)}
            {subs.length > 0 && engCol('Sub-contractors', subs)}
          </div>

          {/* right column: diary */}
          <div className="sjm-r">
            <div className="sjm-nav">
              <span className="showing">
                {eng && (
                  <>
                    <span className={`sjm-av ${eng.isSubcontractor ? 'sub' : ''}`} style={{ background: eng.avatarColor }}>
                      {initials(eng.name)}
                    </span>
                    {eng.name}'s diary
                  </>
                )}
              </span>
              <div className="wkn">
                <button type="button" className="sjm-iconb" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}>
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <b>{wkLabel}</b>
                <button type="button" className="sjm-iconb" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))}>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              {sameDay(week, weekStart(today)) ? (
                <span />
              ) : (
                <button type="button" className="sjm-btn sm ghost" onClick={() => setWeek(weekStart(today))}>
                  This week
                </button>
              )}
            </div>

            <div className="sjm-scroll" ref={scrollRef}>
              <div className="sjm-dhd">
                <div className="corner" />
                {days.map((d) => (
                  <div key={ymd(d)} className={sameDay(d, today) ? 'tday' : ''}>
                    {dlab(d)}
                  </div>
                ))}
              </div>
              <div className="sjm-dgrid">
                <div className="sjm-times">
                  {hours.map((m) => (
                    <div key={m} style={{ height: ROWH }}>
                      {m % 60 ? '' : toHM(m)}
                    </div>
                  ))}
                </div>
                {days.map((d) => {
                  const key = ymd(d);
                  const abs = engId ? absenceOn(engId, key) : [];
                  const items: Item[] = engId
                    ? [
                        ...others.filter((x) => x.engineerId === engId && x.date === key).map((v) => ({ kind: 'other' as const, v })),
                        ...fixedOwn.filter((x) => x.engineerId === engId && x.date === key).map((v) => ({ kind: 'fixed' as const, v })),
                        ...pending.filter((p) => p.engineerId === engId && p.date === key).map((p) => ({ kind: 'mine' as const, p })),
                      ]
                    : [];
                  const gi = ghostDates.indexOf(key);
                  return (
                    <div
                      key={key}
                      data-col={key}
                      className={`sjm-dcol ${sameDay(d, today) ? 'tday' : ''} ${d.getDay() % 6 === 0 ? 'we' : ''} ${abs.length ? 'abs' : ''} ${overCol === key ? 'over' : ''}`}
                      style={{ height: hours.length * ROWH }}
                      onPointerDown={(e) => onColPointerDown(e, key)}
                      onDragOver={(e) => {
                        if (!dragRef.current) return;
                        e.preventDefault();
                        if (overCol !== key) setOverCol(key);
                      }}
                      onDragLeave={() => setOverCol((c) => (c === key ? null : c))}
                      onDrop={(e) => onColDrop(e, key)}
                    >
                      {abs.map((a) => (
                        <span key={a.id} className="sjm-abs">
                          {a.type === 'LEAVE' ? 'Annual leave' : a.type === 'SICK' ? 'Sick' : a.type === 'TRAINING' ? 'Training' : a.note || 'Booked out'}
                          {a.startTime && a.endTime ? ` ${a.startTime}–${a.endTime}` : ''}
                        </span>
                      ))}
                      {lanes(items).map(({ it, l, n }) => {
                        if (it.kind === 'mine') {
                          const p = it.p;
                          return (
                            <div
                              key={p.key}
                              className="sjm-dt mine"
                              draggable
                              style={tileStyle(toMin(p.start), toMin(p.end), l, n)}
                              onDragStart={(e) => {
                                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                const offsetMin = Math.floor(((e.clientY - r.top) / ROWH) * 30 / 30) * 30;
                                dragRef.current = { kind: 'pend', key: p.key, offsetMin };
                                e.dataTransfer.setData('text/plain', p.key);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onDragEnd={() => {
                                dragRef.current = null;
                                setOverCol(null);
                              }}
                            >
                              <div className="dtr">
                                <b>
                                  {p.start} to {p.end}
                                </b>
                                <span className="cur">This job</span>
                              </div>
                              <span className={`dtty ${typeCls(job.type)}`}>
                                {TYPE_META[job.type]?.label} · {job.type === 'QUOTE' ? job.jobNumber : `Job ${job.jobNumber}`}
                              </span>
                              {job.name && <span className="dtn">{job.name}</span>}
                              <span className="dts">{job.site.name}</span>
                              {job.site.postcode && <span className="dts">{job.site.postcode}</span>}
                              <button
                                type="button"
                                className="dtx"
                                aria-label="Remove booking"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={() => setPending((prev) => prev.filter((x) => x.key !== p.key))}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        }
                        if (it.kind === 'fixed') {
                          const v = it.v;
                          return (
                            <div
                              key={`f${v.id}`}
                              className={`sjm-dt ${typeCls(job.type)} locked`}
                              style={tileStyle(toMin(v.startTime), toMin(v.endTime), l, n)}
                              title={`This job · ${v.outcome}`}
                            >
                              <div className="dtr">
                                <b>
                                  {v.startTime} to {v.endTime}
                                </b>
                                <span className="dtst" style={{ background: '#ECEEE9', color: '#4C514B' }}>
                                  {v.outcome}
                                </span>
                              </div>
                              <span className={`dtty ${typeCls(job.type)}`}>
                                {TYPE_META[job.type]?.label} · {job.type === 'QUOTE' ? job.jobNumber : `Job ${job.jobNumber}`}
                              </span>
                              <span className="dtn">{job.name}</span>
                              <span className="dlock">
                                <Lock className="w-3 h-3" />
                              </span>
                            </div>
                          );
                        }
                        const v = it.v;
                        const S = STATUS_META[v.job.status] || STATUS_META.ALLOCATED;
                        return (
                          <div
                            key={`o${v.id}`}
                            className={`sjm-dt ${typeCls(v.job.type)}`}
                            style={tileStyle(toMin(v.startTime), toMin(v.endTime), l, n)}
                            title={`${v.startTime} to ${v.endTime}\n${TYPE_META[v.job.type]?.label} · Job ${v.job.jobNumber}\n${v.job.name}\n${v.job.client.name}\n${[v.job.site.name, v.job.site.postcode].filter(Boolean).join(', ')}`}
                          >
                            <div className="dtr">
                              <b>
                                {v.startTime} to {v.endTime}
                              </b>
                              <span className="dtst" style={{ background: S.bg, color: S.ink }}>
                                <i style={{ background: S.color }} />
                                {S.short}
                              </span>
                            </div>
                            <span className={`dtty ${typeCls(v.job.type)}`}>
                              {TYPE_META[v.job.type]?.label} · Job {v.job.jobNumber}
                            </span>
                            <span className="dtn">{v.job.name}</span>
                            <span className="dts">{v.job.client.name}</span>
                            <span className="dts">{v.job.site.name}</span>
                            {v.job.site.postcode && <span className="dts">{v.job.site.postcode}</span>}
                          </div>
                        );
                      })}
                      {draw && gi > -1 && (
                        <div
                          className="sjm-ghost"
                          style={{
                            top: ((draw.s - T0M) / 30) * ROWH + 1,
                            height: ((draw.e - draw.s) / 30) * ROWH - 2,
                          }}
                        >
                          {gi === 0
                            ? `${toHM(draw.s)} to ${toHM(Math.min(draw.e, T1M - 1))}${ghostDates.length > 1 ? `, ${ghostDates.length} days` : ''}`
                            : ''}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {toast && <div className="sjm-toast">{toast}</div>}
      </div>
    </div>
  );
}
